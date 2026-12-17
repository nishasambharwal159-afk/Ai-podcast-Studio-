import { extractText, getDocumentProxy } from 'unpdf';
import { createTextInteractionWithFallback, formatGeminiError } from './geminiClient.ts';
import { countWords, formatExtractedPdfPages } from '../src/utils/podcastUtils.ts';
import type { ExtractedDocument } from '../src/types/podcast.ts';

export async function extractPdfDocument(
  buffer: Buffer,
  fileName: string
): Promise<ExtractedDocument> {
  if (!buffer || buffer.length === 0) {
    throw new Error('The uploaded PDF file is empty.');
  }

  let pageCount = 0;
  let combinedText = '';
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;

  try {
    const uint8 = new Uint8Array(buffer);
    pdf = await getDocumentProxy(uint8);
    pageCount = pdf.numPages || 0;
    const result = await extractText(pdf, { mergePages: false });
    const pages = Array.isArray(result.text) ? result.text : [String(result.text ?? '')];
    pageCount = result.totalPages || pageCount || pages.length;

    combinedText = formatExtractedPdfPages(pages, pageCount);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('password')) {
      throw new Error('This PDF is password-protected. Please upload an unlocked PDF.');
    }
    // Fall through to Gemini multimodal extraction if standard text extraction fails
  } finally {
    if (pdf?.loadingTask) {
      await pdf.loadingTask.destroy().catch(() => {});
    }
  }

  // If scanned/image-based PDF with negligible text, use Gemini multimodal document extraction
  if (combinedText.trim().length < 15 && buffer.length <= 15 * 1024 * 1024) {
    try {
      const base64Pdf = buffer.toString('base64');
      const interaction = await createTextInteractionWithFallback({
        input: [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: base64Pdf,
          },
          {
            type: 'text',
            text: 'Extract all readable text, headings, key concepts, tables, and notes from this PDF document accurately in reading order. Preserve important details without summarizing away key facts.',
          },
        ],
      });

      const ocrText = interaction.output_text?.trim() || '';
      if (ocrText.length >= 20) {
        return {
          text: ocrText,
          pageCount: Math.max(pageCount, 1),
          wordCount: countWords(ocrText),
          charCount: ocrText.length,
          fileName,
          extractionMethod: 'gemini-ocr',
        };
      }
    } catch (err) {
      throw new Error(formatGeminiError(err));
    }
  }

  if (!combinedText.trim()) {
    throw new Error(
      'Could not extract readable text from this PDF. Please try another PDF or paste the text directly.'
    );
  }

  return {
    text: combinedText,
    pageCount: Math.max(pageCount, 1),
    wordCount: countWords(combinedText),
    charCount: combinedText.length,
    fileName,
    extractionMethod: 'pdf-text',
  };
}
