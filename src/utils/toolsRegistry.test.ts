import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_TOOLS_CATALOG,
  IMAGE_STYLES,
  TOOL_CATEGORIES,
  getToolById,
  searchToolsCatalog,
} from './toolsRegistry.ts';

test('AI_TOOLS_CATALOG contains all 6 categories and every required tool', () => {
  assert.equal(TOOL_CATEGORIES.length, 6);
  const byCategory = (cat: string) => AI_TOOLS_CATALOG.filter((t) => t.category === cat);

  assert.equal(byCategory('audio').length, 9);
  assert.equal(byCategory('video').length, 10);
  assert.ok(byCategory('image').length >= 1);
  assert.equal(byCategory('study').length, 12);
  assert.equal(byCategory('solver').length, 10);
  assert.equal(byCategory('productivity').length, 10);

  const ids = new Set(AI_TOOLS_CATALOG.map((t) => t.id));
  assert.equal(ids.size, AI_TOOLS_CATALOG.length, 'Every tool ID must be unique');

  const requiredNames = [
    'PDF to Podcast',
    'AI Voice Generator',
    'Podcast Transcript Generator',
    'PDF to Animated Video',
    'AI Whiteboard Animation',
    'AI Subtitle Generator',
    'AI Image Generator',
    'MCQ Generator',
    'Definition Finder',
    'Image Question Solver',
    'Mathematics Solver',
    'PDF Question Extractor',
    'Text Translator',
    'Grammar Checker',
    'Document Analyzer',
    'AI Learning Path Generator',
  ];
  for (const name of requiredNames) {
    assert.ok(
      AI_TOOLS_CATALOG.some((t) => t.name === name),
      `Expected tool "${name}" in catalog`
    );
  }
});

test('IMAGE_STYLES provides all 14 required image generation styles', () => {
  assert.equal(IMAGE_STYLES.length, 14);
  const names = IMAGE_STYLES.map((s) => s.id);
  for (const expected of [
    'Realistic',
    'Anime',
    '3D',
    'Cartoon',
    'Digital Art',
    'Cinematic',
    'Watercolor',
    'Oil Painting',
    'Sketch',
    'Fantasy',
    'Minimalist',
    'Pixel Art',
    'Illustration',
    'Poster Design',
  ]) {
    assert.ok(names.includes(expected as (typeof IMAGE_STYLES)[number]['id']));
  }
});

test('searchToolsCatalog filters accurately by keyword and category', () => {
  const imageMatches = searchToolsCatalog(AI_TOOLS_CATALOG, 'image');
  assert.ok(imageMatches.some((t) => t.id === 'ai-image-generator'));
  assert.ok(imageMatches.some((t) => t.id === 'image-question-solver'));

  const mcqMatches = searchToolsCatalog(AI_TOOLS_CATALOG, 'MCQ');
  assert.ok(mcqMatches.some((t) => t.id === 'mcq-generator'));

  const pdfStudyMatches = searchToolsCatalog(AI_TOOLS_CATALOG, 'pdf', 'productivity');
  assert.ok(pdfStudyMatches.every((t) => t.category === 'productivity'));
  assert.ok(pdfStudyMatches.some((t) => t.id === 'pdf-question-extractor'));

  assert.equal(getToolById('ai-image-generator')?.workspaceKind, 'image-generator');
});
