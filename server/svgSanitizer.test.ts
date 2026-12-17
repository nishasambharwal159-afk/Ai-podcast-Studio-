import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractRawSvgMarkup,
  getSvgDimensionsForAspectRatio,
  sanitizeAndNormalizeSvg,
} from './svgSanitizer.ts';

test('getSvgDimensionsForAspectRatio returns expected studio dimensions', () => {
  assert.deepEqual(getSvgDimensionsForAspectRatio('1:1'), { width: 1024, height: 1024 });
  assert.deepEqual(getSvgDimensionsForAspectRatio('16:9'), { width: 1280, height: 720 });
  assert.deepEqual(getSvgDimensionsForAspectRatio('9:16'), { width: 720, height: 1280 });
  assert.deepEqual(getSvgDimensionsForAspectRatio('4:3'), { width: 1024, height: 768 });
});

test('extractRawSvgMarkup strips markdown fences cleanly', () => {
  const raw = 'Here is artwork:\n```svg\n<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30"/></svg>\n```\nEnjoy!';
  const extracted = extractRawSvgMarkup(raw);
  assert.ok(extracted?.startsWith('<svg'));
  assert.ok(extracted?.endsWith('</svg>'));
});

test('sanitizeAndNormalizeSvg removes scripts, event handlers, and external URLs while adding xmlns & dimensions', () => {
  const dirty = `<svg onclick="alert(1)" viewBox="0 0 500 500">
    <script>fetch('https://evil.test')</script>
    <foreignObject><div>bad</div></foreignObject>
    <image href="https://evil.test/x.png" width="10" height="10"/>
    <rect x="0" y="0" width="500" height="500" fill="#111827" onload="hack()"/>
  </svg>`;

  const clean = sanitizeAndNormalizeSvg(dirty, '16:9');
  assert.ok(clean);
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('<foreignObject'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(!clean.includes('onload'));
  assert.ok(!clean.includes('https://evil.test'));
  assert.match(clean, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(clean, /width="1280" height="720"/);
});
