import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractPdfDocument } from './server/pdfExtractor.ts';
import {
  generateFullPodcast,
  generatePodcastScriptOnly,
  synthesizeVoiceoverAudio,
} from './server/podcastPipeline.ts';
import { formatGeminiError } from './server/geminiClient.ts';
import { planVideoScenes } from './server/videoScenePlanner.ts';
import { renderMp4FromPlates } from './server/videoRenderer.ts';
import {
  generateLearningPath,
  generateStudyMaterial,
  runProductivityTransform,
  runTutorChat,
} from './server/learningAiService.ts';
import {
  generateOrEditImages,
  ImageGenerationApiError,
} from './server/imageGeneratorService.ts';
import type {
  ImageAspectRatio,
  ImageEngineId,
  ImageQualityTier,
  ImageStyleId,
  InputMode,
  PodcastCustomization,
  PodcastLanguage,
  PodcastSpeed,
  PodcastStyle,
  ProductivityTransformKind,
  StudyFormat,
  TranscriptSegment,
  TutorMode,
  VideoCustomization,
} from './src/types/podcast.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '25mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB PDF limit
  },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.mimetype === 'application/x-pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      cb(new Error('Only PDF files are supported.'));
      return;
    }
    cb(null, true);
  },
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/extract-pdf', (req, res) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || 'Failed to upload PDF.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a PDF file to upload.' });
      return;
    }

    try {
      const extracted = await extractPdfDocument(req.file.buffer, req.file.originalname);
      res.json(extracted);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PDF extraction failed.';
      res.status(422).json({ error: message });
    }
  });
});

app.post('/api/podcasts/generate', async (req, res) => {
  const { sourceText, sourceName, customization, inputMode } = req.body as {
    sourceText?: string;
    sourceName?: string;
    customization?: PodcastCustomization;
    inputMode?: InputMode;
  };

  if (!sourceText || typeof sourceText !== 'string' || sourceText.trim().length < 40) {
    res.status(400).json({
      error: 'Please provide at least a short paragraph of text or upload a PDF before generating.',
    });
    return;
  }

  if (!customization) {
    res.status(400).json({ error: 'Missing podcast customization settings.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const abortController = new AbortController();
  let closed = false;

  res.on('close', () => {
    if (!res.writableEnded) {
      closed = true;
      abortController.abort();
    }
  });

  const sendEvent = (event: string, data: unknown) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const keepAlive = setInterval(() => {
    if (!closed && !res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 15000);

  try {
    const result = await generateFullPodcast({
      sourceText: sourceText.trim(),
      sourceName: sourceName?.trim() || 'Pasted Notes',
      customization,
      inputMode: inputMode === 'questions' ? 'questions' : 'document',
      onProgress: (progress) => sendEvent('progress', progress),
      signal: abortController.signal,
    });

    sendEvent('result', result);
    res.end();
  } catch (err) {
    const message = formatGeminiError(err);
    sendEvent('error', { error: message });
    res.end();
  } finally {
    clearInterval(keepAlive);
  }
});

app.post('/api/videos/plan-scenes', async (req, res) => {
  const {
    title,
    summary,
    sourceText,
    inputMode,
    language,
    transcript,
    actualDurationSec,
    videoCustomization,
  } = req.body as {
    title?: string;
    summary?: string;
    sourceText?: string;
    inputMode?: InputMode;
    language?: PodcastLanguage;
    transcript?: TranscriptSegment[];
    actualDurationSec?: number;
    videoCustomization?: VideoCustomization;
  };

  if (!Array.isArray(transcript) || transcript.length === 0 || !videoCustomization) {
    res.status(400).json({ error: 'Missing transcript or video customization settings.' });
    return;
  }

  try {
    const planned = await planVideoScenes({
      title: title?.trim() || 'Educational Video Lesson',
      summary: summary?.trim() || '',
      sourceText: sourceText?.trim() || '',
      inputMode: inputMode === 'questions' ? 'questions' : 'document',
      language: language || 'english',
      transcript,
      actualDurationSec: Number(actualDurationSec) || transcript[transcript.length - 1].endTimeSec || 10,
      videoCustomization,
    });
    res.json(planned);
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 60 * 1024 * 1024, // 60 MB per uploaded asset/audio
    files: 250,
  },
});

app.post(
  '/api/videos/render-mp4',
  videoUpload.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'frames', maxCount: 240 },
  ]),
  async (req, res) => {
    try {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const audioFile = files?.audio?.[0];
      const frameFiles = files?.frames || [];
      const metaRaw = req.body?.meta;

      if (!audioFile || frameFiles.length === 0 || typeof metaRaw !== 'string') {
        res.status(400).json({ error: 'Missing audio, animation plates, or render metadata.' });
        return;
      }

      const meta = JSON.parse(metaRaw) as {
        durationsSec?: number[];
        width?: number;
        height?: number;
        srtSubtitles?: string;
      };

      const durationsSec = Array.isArray(meta.durationsSec) ? meta.durationsSec : [];
      if (durationsSec.length !== frameFiles.length) {
        res.status(400).json({ error: 'Frame count and duration metadata mismatch.' });
        return;
      }

      const frames = frameFiles.map((file, idx) => ({
        buffer: file.buffer,
        ext: (file.mimetype === 'image/png' ? 'png' : 'jpg') as 'jpg' | 'png',
        durationSec: Math.max(0.1, Number(durationsSec[idx]) || 1),
      }));

      const mp4Buffer = await renderMp4FromPlates({
        frames,
        audioBuffer: audioFile.buffer,
        audioExt: audioFile.mimetype.includes('wav') ? 'wav' : 'mp3',
        width: Number(meta.width) || 1280,
        height: Number(meta.height) || 720,
        srtSubtitles: typeof meta.srtSubtitles === 'string' ? meta.srtSubtitles : undefined,
      });

      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', String(mp4Buffer.length));
      res.send(mp4Buffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to render MP4 video.';
      res.status(500).json({ error: message });
    }
  }
);

app.post('/api/tutor/chat', async (req, res) => {
  const {
    message,
    mode,
    language,
    simpleMode,
    documentTitle,
    documentText,
    imageBase64,
    imageMimeType,
    history,
  } = req.body as {
    message?: string;
    mode?: TutorMode;
    language?: PodcastLanguage;
    simpleMode?: boolean;
    documentTitle?: string;
    documentText?: string;
    imageBase64?: string;
    imageMimeType?: string;
    history?: { role: 'user' | 'assistant'; text: string }[];
  };

  if (!message || typeof message !== 'string' || message.trim().length < 2) {
    res.status(400).json({ error: 'Please enter a question or prompt for the AI Tutor.' });
    return;
  }

  try {
    const result = await runTutorChat({
      message: message.trim(),
      mode: mode || 'ask-anything',
      language: language || 'english',
      simpleMode: Boolean(simpleMode),
      documentTitle,
      documentText,
      imageBase64,
      imageMimeType,
      history,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

app.post('/api/study/generate', async (req, res) => {
  const {
    format,
    sourceText,
    sourceName,
    language,
    summaryLength,
    marksTier,
    itemCount,
  } = req.body as {
    format?: StudyFormat;
    sourceText?: string;
    sourceName?: string;
    language?: PodcastLanguage;
    summaryLength?: 'short' | 'medium' | 'detailed';
    marksTier?: 'mixed' | '2' | '5' | '10';
    itemCount?: number;
  };

  if (!sourceText || typeof sourceText !== 'string' || sourceText.trim().length < 40) {
    res.status(400).json({
      error: 'Please upload a PDF or paste at least 40 characters of study material.',
    });
    return;
  }

  if (!format) {
    res.status(400).json({ error: 'Missing target study material format.' });
    return;
  }

  try {
    const generated = await generateStudyMaterial({
      format,
      sourceText,
      sourceName,
      language: language || 'english',
      summaryLength,
      marksTier,
      itemCount,
    });
    res.json(generated);
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

app.post('/api/learning-path/generate', async (req, res) => {
  const { subject, topic, level, language, sourceText } = req.body as {
    subject?: string;
    topic?: string;
    level?: 'beginner' | 'intermediate' | 'exam-prep';
    language?: PodcastLanguage;
    sourceText?: string;
  };

  if (!topic || typeof topic !== 'string' || topic.trim().length < 2) {
    res.status(400).json({ error: 'Please specify a topic for your Learning Path.' });
    return;
  }

  try {
    const generated = await generateLearningPath({
      subject: subject?.trim() || 'General Knowledge',
      topic: topic.trim(),
      level: level || 'beginner',
      language: language || 'english',
      sourceText,
    });
    res.json(generated);
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

app.post('/api/images/generate', async (req, res) => {
  const {
    prompt,
    style,
    aspectRatio,
    quality,
    engine,
    count,
    negativePrompt,
    referenceImageBase64,
    referenceImageMimeType,
    mode,
    stream,
  } = req.body as {
    prompt?: string;
    style?: ImageStyleId;
    aspectRatio?: ImageAspectRatio;
    quality?: ImageQualityTier;
    engine?: ImageEngineId;
    count?: number;
    negativePrompt?: string;
    referenceImageBase64?: string;
    referenceImageMimeType?: string;
    mode?: 'generate' | 'edit' | 'similar';
    stream?: boolean;
  };

  if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
    res.status(400).json({
      error: 'Please enter a descriptive prompt (at least 3 characters) for image generation.',
    });
    return;
  }

  const wantsSse =
    Boolean(stream) ||
    String(req.headers.accept || '')
      .toLowerCase()
      .includes('text/event-stream');

  if (!wantsSse) {
    try {
      const result = await generateOrEditImages({
        prompt: prompt.trim(),
        style: style || 'Realistic',
        aspectRatio: aspectRatio || '1:1',
        quality: quality || 'standard',
        engine: engine || 'vector-studio',
        count: Number(count) || 1,
        negativePrompt,
        referenceImageBase64,
        referenceImageMimeType,
        mode: mode || 'generate',
      });
      res.json(result);
    } catch (err) {
      if (err instanceof ImageGenerationApiError) {
        res.status(err.statusCode).json({
          error: err.message,
          requiresPaidKey: err.requiresPaidKey,
        });
        return;
      }
      res.status(500).json({ error: formatGeminiError(err) });
    }
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const abortController = new AbortController();
  let closed = false;

  res.on('close', () => {
    if (!res.writableEnded) {
      closed = true;
      abortController.abort();
    }
  });

  const sendEvent = (event: string, data: unknown) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const keepAlive = setInterval(() => {
    if (!closed && !res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 15000);

  try {
    const result = await generateOrEditImages({
      prompt: prompt.trim(),
      style: style || 'Realistic',
      aspectRatio: aspectRatio || '1:1',
      quality: quality || 'standard',
      engine: engine || 'vector-studio',
      count: Number(count) || 1,
      negativePrompt,
      referenceImageBase64,
      referenceImageMimeType,
      mode: mode || 'generate',
      signal: abortController.signal,
      onProgress: (progress) => sendEvent('progress', progress),
    });
    sendEvent('result', result);
    res.end();
  } catch (err) {
    if (err instanceof ImageGenerationApiError) {
      sendEvent('error', {
        error: err.message,
        requiresPaidKey: err.requiresPaidKey,
        statusCode: err.statusCode,
      });
    } else {
      sendEvent('error', {
        error: formatGeminiError(err),
        requiresPaidKey: false,
        statusCode: 500,
      });
    }
    res.end();
  } finally {
    clearInterval(keepAlive);
  }
});

app.post('/api/audio/tts', async (req, res) => {
  const { text, language, voiceType, speed, style } = req.body as {
    text?: string;
    language?: PodcastLanguage;
    voiceType?: 'male' | 'female';
    speed?: PodcastSpeed;
    style?: PodcastStyle;
  };

  if (!text || typeof text !== 'string' || text.trim().length < 5) {
    res.status(400).json({ error: 'Please enter at least 5 characters of text to synthesize.' });
    return;
  }

  try {
    const result = await synthesizeVoiceoverAudio({
      text: text.trim(),
      language: language || 'english',
      voiceType: voiceType === 'female' ? 'female' : 'male',
      speed: speed || 'normal',
      style: style || 'educational',
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

app.post('/api/audio/script', async (req, res) => {
  const { sourceText, sourceName, inputMode, customization } = req.body as {
    sourceText?: string;
    sourceName?: string;
    inputMode?: InputMode;
    customization?: PodcastCustomization;
  };

  if (!sourceText || typeof sourceText !== 'string' || sourceText.trim().length < 40) {
    res.status(400).json({
      error: 'Please provide at least 40 characters of content or upload a PDF to generate a script.',
    });
    return;
  }

  try {
    const result = await generatePodcastScriptOnly({
      sourceText: sourceText.trim(),
      sourceName: sourceName?.trim() || 'Study Material',
      inputMode: inputMode === 'questions' ? 'questions' : 'document',
      customization: customization || {
        language: 'english',
        durationMinutes: 5,
        hosts: 2,
        voiceType: 'male',
        speed: 'normal',
        style: 'educational',
        host1Name: 'Rajesh',
        host2Name: 'Ananya',
      },
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

app.post('/api/tools/transform', async (req, res) => {
  const { kind, sourceText, sourceName, language, targetLanguage, rewriteTone } = req.body as {
    kind?: ProductivityTransformKind;
    sourceText?: string;
    sourceName?: string;
    language?: PodcastLanguage;
    targetLanguage?: string;
    rewriteTone?: 'Academic' | 'Simple' | 'Concise' | 'Engaging';
  };

  if (!kind) {
    res.status(400).json({ error: 'Missing AI tool transform kind.' });
    return;
  }
  if (!sourceText || typeof sourceText !== 'string' || sourceText.trim().length < 5) {
    res.status(400).json({ error: 'Please provide text or upload a PDF first.' });
    return;
  }

  try {
    const result = await runProductivityTransform({
      kind,
      sourceText: sourceText.trim(),
      sourceName,
      language: language || 'english',
      targetLanguage,
      rewriteTone,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: formatGeminiError(err) });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Podcast Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
