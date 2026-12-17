import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignScenesToTranscript,
  assignBatchTimestamps,
  batchDialogueTurns,
  buildSrtSubtitles,
  chunkDocumentText,
  cleanDisplayTranscriptText,
  computeTargetWordCount,
  countWords,
  findActiveSceneIndex,
  findActiveSegmentIndex,
  formatExtractedPdfPages,
  formatSrtTimestamp,
  formatTimecode,
  formatTranscriptForCopy,
  getVideoDimensions,
  sanitizeFileName,
  splitTextByKeywords,
} from './podcastUtils.ts';

test('countWords handles English, Hindi, and whitespace cleanly', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n\t '), 0);
  assert.equal(countWords('Hello world from AI Podcast Studio'), 6);
  assert.equal(countWords('नमस्ते दोस्तों आज हम विज्ञान पढ़ेंगे'), 6);
});

test('chunkDocumentText preserves content across multi-paragraph splits', () => {
  const para1 = 'A'.repeat(120);
  const para2 = 'B'.repeat(120);
  const para3 = 'C'.repeat(120);
  const full = `${para1}\n\n${para2}\n\n${para3}`;
  const chunks = chunkDocumentText(full, 260);
  assert.equal(chunks.length, 2);
  assert.ok(chunks[0].includes(para1));
  assert.ok(chunks[0].includes(para2));
  assert.ok(chunks[1].includes(para3));
});

test('computeTargetWordCount scales monotonically with speed and duration', () => {
  const slow5 = computeTargetWordCount(5, 'slow');
  const normal5 = computeTargetWordCount(5, 'normal');
  const fast5 = computeTargetWordCount(5, 'fast');
  assert.ok(slow5 < normal5 && normal5 < fast5);

  const normal15 = computeTargetWordCount(15, 'normal');
  assert.ok(normal15 > normal5);
});

test('batchDialogueTurns groups turns within character and count limits', () => {
  const turns = Array.from({ length: 10 }, (_, idx) => ({
    speaker: (idx % 2 === 0 ? 'Host 1' : 'Host 2') as 'Host 1' | 'Host 2',
    text: 'This is a natural conversational turn with enough words to test batching.',
  }));
  const batches = batchDialogueTurns(turns, 260, 4);
  assert.ok(batches.length >= 3);
  const flattened = batches.flat();
  assert.equal(flattened.length, 10);
});

test('assignBatchTimestamps creates contiguous monotonic segment bounds', () => {
  const batch = [
    { id: 'seg-1', speaker: 'Host 1' as const, hostName: 'Rajesh', role: 'male' as const, text: 'Hello' },
    { id: 'seg-2', speaker: 'Host 2' as const, hostName: 'Ananya', role: 'female' as const, text: 'Hello there, welcome back to the show!' },
  ];
  const timed = assignBatchTimestamps(batch, 10, 12);
  assert.equal(timed[0].startTimeSec, 10);
  assert.equal(timed[0].endTimeSec, timed[1].startTimeSec);
  assert.equal(timed[1].endTimeSec, 22);
  assert.ok(timed[1].endTimeSec - timed[1].startTimeSec > timed[0].endTimeSec - timed[0].startTimeSec);
});

test('formatTimecode formats seconds and hours cleanly', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(65), '01:05');
  assert.equal(formatTimecode(3661), '1:01:01');
});

test('findActiveSegmentIndex locates active speaking segment', () => {
  const transcript = [
    { id: '1', speaker: 'Host 1' as const, hostName: 'Rajesh', role: 'male' as const, text: 'One', startTimeSec: 0, endTimeSec: 4 },
    { id: '2', speaker: 'Host 2' as const, hostName: 'Ananya', role: 'female' as const, text: 'Two', startTimeSec: 4, endTimeSec: 9 },
  ];
  assert.equal(findActiveSegmentIndex(transcript, 1.5), 0);
  assert.equal(findActiveSegmentIndex(transcript, 4.0), 1);
  assert.equal(findActiveSegmentIndex(transcript, 15.0), 1);
});

test('formatTranscriptForCopy and sanitizeFileName format output safely', () => {
  const formatted = formatTranscriptForCopy('Physics 101', 'english', 'educational', [
    { id: '1', speaker: 'Host 1', hostName: 'Rajesh', role: 'male', text: 'Welcome!', startTimeSec: 0, endTimeSec: 2 },
  ]);
  assert.ok(formatted.includes('Host 1 (Rajesh): Welcome!'));
  assert.equal(sanitizeFileName('Quantum Physics: Chapter 1!'), 'quantum-physics-chapter-1');
});

test('cleanDisplayTranscriptText removes TTS breath/pipe markers cleanly', () => {
  assert.equal(
    cleanDisplayTranscriptText('<breath> |Yeah|, that is <laugh> amazing!'),
    'Yeah, that is (laughs) amazing!'
  );
});

test('formatExtractedPdfPages cleans whitespace and numbers multi-page PDFs', () => {
  assert.equal(formatExtractedPdfPages(['  Hello   world  '], 1), 'Hello world');
  assert.equal(
    formatExtractedPdfPages(['Page   one\n\n\ntext', '', 'Page two'], 3),
    '[Page 1]\nPage one\n\ntext\n\n[Page 3]\nPage two'
  );
});

test('getVideoDimensions returns even dimensions for 16:9 and 9:16 formats', () => {
  const hd = getVideoDimensions('720p', '16:9');
  assert.deepEqual(hd, { width: 1280, height: 720 });
  const sdPortrait = getVideoDimensions('480p', '9:16');
  assert.equal(sdPortrait.width, 480);
  assert.equal(sdPortrait.width % 2, 0);
  assert.equal(sdPortrait.height % 2, 0);
  assert.ok(sdPortrait.height > sdPortrait.width);
});

test('formatSrtTimestamp and buildSrtSubtitles produce valid SRT cues', () => {
  assert.equal(formatSrtTimestamp(65.25), '00:01:05,250');
  const srt = buildSrtSubtitles([
    { id: '1', speaker: 'Host 1', hostName: 'Rajesh', role: 'male', text: 'Photosynthesis uses sunlight.', startTimeSec: 0, endTimeSec: 3.5 },
    { id: '2', speaker: 'Host 2', hostName: 'Ananya', role: 'female', text: 'And releases oxygen!', startTimeSec: 3.5, endTimeSec: 6.2 },
  ]);
  assert.ok(srt.includes('1\n00:00:00,000 --> 00:00:03,500\nRajesh: Photosynthesis uses sunlight.'));
  assert.ok(srt.includes('2\n00:00:03,500 --> 00:00:06,200\nAnanya: And releases oxygen!'));
});

test('alignScenesToTranscript builds contiguous scenes matching audio bounds and finds active scene', () => {
  const transcript = [
    { id: '1', speaker: 'Host 1' as const, hostName: 'Rajesh', role: 'male' as const, text: 'Intro', startTimeSec: 0, endTimeSec: 4 },
    { id: '2', speaker: 'Host 2' as const, hostName: 'Ananya', role: 'female' as const, text: 'Stage A', startTimeSec: 4, endTimeSec: 10 },
    { id: '3', speaker: 'Host 1' as const, hostName: 'Rajesh', role: 'male' as const, text: 'Stage B', startTimeSec: 10, endTimeSec: 18 },
    { id: '4', speaker: 'Host 2' as const, hostName: 'Ananya', role: 'female' as const, text: 'Summary', startTimeSec: 18, endTimeSec: 25 },
  ];
  const rawScenes = [
    {
      id: 'sc-1',
      sceneIndex: 0,
      title: 'Intro Concept',
      subtitle: 'Opening hook',
      visualKind: 'definition-card' as const,
      visualInstruction: 'Show chloroplast',
      keywords: ['Chloroplast'],
      elements: [{ label: 'Leaf', detail: 'Solar factory' }],
      speakerMood: 'explaining' as const,
      accentColor: '#6366f1',
      startSegmentIndex: 0,
    },
    {
      id: 'sc-2',
      sceneIndex: 1,
      title: 'Calvin Cycle',
      subtitle: 'Sugar synthesis',
      visualKind: 'flowchart' as const,
      visualInstruction: 'Show ATP and NADPH arrows',
      keywords: ['ATP', 'RuBisCO'],
      elements: [{ label: 'ATP', detail: 'Energy carrier' }],
      speakerMood: 'excited' as const,
      accentColor: '#10b981',
      startSegmentIndex: 2,
    },
  ];
  const aligned = alignScenesToTranscript(rawScenes, transcript, 25);
  assert.equal(aligned.length, 2);
  assert.equal(aligned[0].startTimeSec, 0);
  assert.equal(aligned[0].endTimeSec, aligned[1].startTimeSec);
  assert.equal(aligned[1].endTimeSec, 25);
  assert.equal(findActiveSceneIndex(aligned, 2), 0);
  assert.equal(findActiveSceneIndex(aligned, 12), 1);
});

test('splitTextByKeywords highlights matching terms without losing text', () => {
  const tokens = splitTextByKeywords('Chlorophyll absorbs blue light and makes ATP.', ['ATP', 'Chlorophyll']);
  const highlighted = tokens.filter((t) => t.highlighted).map((t) => t.text);
  assert.deepEqual(highlighted, ['Chlorophyll', 'ATP']);
  assert.equal(tokens.map((t) => t.text).join(''), 'Chlorophyll absorbs blue light and makes ATP.');
});

