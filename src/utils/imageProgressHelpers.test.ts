import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampInflightImagePercent,
  computeSmoothNextPercent,
  formatImageNoticeInfo,
  getCanvasAspectContainerClass,
  getImageStageForPercent,
} from './imageProgressHelpers.ts';

test('clampInflightImagePercent bounds in-flight progress strictly below 100%', () => {
  assert.equal(clampInflightImagePercent(-10), 2);
  assert.equal(clampInflightImagePercent(0), 2);
  assert.equal(clampInflightImagePercent(47.6), 48);
  assert.equal(clampInflightImagePercent(100), 92);
  assert.equal(clampInflightImagePercent(Number.NaN), 4);
});

test('computeSmoothNextPercent eases upward and never regresses', () => {
  assert.equal(computeSmoothNextPercent(40, 20), 40);
  const next = computeSmoothNextPercent(10, 60);
  assert.ok(next > 10 && next <= 60);
  assert.equal(computeSmoothNextPercent(99, 100), 100);
});

test('getImageStageForPercent maps ChatGPT-style stages and progressive blur', () => {
  const early = getImageStageForPercent(12, { count: 1, style: 'Anime', mode: 'generate' });
  assert.equal(early.stageLabel, 'Analyzing prompt');
  assert.ok(early.blurPx >= 20);

  const mid = getImageStageForPercent(64, { count: 2, completedCount: 1, style: '3D' });
  assert.equal(mid.stageLabel, 'Rendering lighting & detail');
  assert.match(mid.detail, /1 of 2/);
  assert.ok(mid.blurPx < early.blurPx);

  const done = getImageStageForPercent(100, { count: 1, style: 'Realistic' });
  assert.equal(done.stageLabel, 'Completed');
  assert.equal(done.blurPx, 0);
  assert.equal(done.revealOpacity, 1);
});

test('getCanvasAspectContainerClass returns matching Tailwind aspect classes', () => {
  assert.match(getCanvasAspectContainerClass('1:1'), /aspect-square/);
  assert.match(getCanvasAspectContainerClass('16:9'), /aspect-video/);
  assert.match(getCanvasAspectContainerClass('9:16'), /aspect-\[9\/16\]/);
  assert.match(getCanvasAspectContainerClass('4:3'), /aspect-\[4\/3\]/);
});

test('formatImageNoticeInfo classifies billing/429 errors cleanly', () => {
  const paidNotice = formatImageNoticeInfo(
    'Gemini API rate limit or quota reached (429 RESOURCE_EXHAUSTED).',
    true
  );
  assert.equal(paidNotice.isQuotaOrBilling, true);
  assert.equal(paidNotice.canQuickRetry, true);
  assert.match(paidNotice.actionHint, /Settings > Secrets/);

  const genericNotice = formatImageNoticeInfo('Prompt failed moderation check.', false);
  assert.equal(genericNotice.isQuotaOrBilling, false);
  assert.equal(genericNotice.title, 'Image Generation Notice');
});
