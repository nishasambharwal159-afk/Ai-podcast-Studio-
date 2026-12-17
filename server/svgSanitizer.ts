import type { ImageAspectRatio } from '../src/types/podcast.ts';

export function getSvgDimensionsForAspectRatio(aspectRatio: ImageAspectRatio): {
  width: number;
  height: number;
} {
  switch (aspectRatio) {
    case '16:9':
      return { width: 1280, height: 720 };
    case '9:16':
      return { width: 720, height: 1280 };
    case '4:3':
      return { width: 1024, height: 768 };
    case '1:1':
    default:
      return { width: 1024, height: 1024 };
  }
}

export function extractRawSvgMarkup(modelOutput: string): string | null {
  if (!modelOutput || typeof modelOutput !== 'string') return null;

  const strippedFences = modelOutput
    .replace(/```(?:svg|xml|html)?\s*/gi, '')
    .replace(/```/g, '')
    .trim();

  const startIdx = strippedFences.search(/<svg\b/i);
  const endIdx = strippedFences.toLowerCase().lastIndexOf('</svg>');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return null;
  }

  return strippedFences.slice(startIdx, endIdx + '</svg>'.length);
}

export function sanitizeAndNormalizeSvg(
  rawInput: string,
  aspectRatio: ImageAspectRatio
): string | null {
  const extracted = extractRawSvgMarkup(rawInput);
  if (!extracted) return null;

  const { width, height } = getSvgDimensionsForAspectRatio(aspectRatio);

  // Strip dangerous or external elements/attributes so the SVG renders safely in <img>/<canvas>
  let safe = extracted
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:href|xlink:href)\s*=\s*(?:"(?:javascript:|https?:|\/\/)[^"]*"|'(?:javascript:|https?:|\/\/)[^']*')/gi, '')
    .replace(/url\(\s*['"]?(?:https?:|\/\/)[^)]*\)/gi, 'none');

  // Ensure root <svg> includes clean xmlns and exact target viewBox/dimensions
  const openTagMatch = safe.match(/^<svg\b([^>]*)>/i);
  if (!openTagMatch) return null;

  let attrs = openTagMatch[1] || '';
  if (!/\bxmlns\s*=/i.test(attrs)) {
    attrs += ' xmlns="http://www.w3.org/2000/svg"';
  }
  if (!/\bviewBox\s*=/i.test(attrs)) {
    attrs += ` viewBox="0 0 ${width} ${height}"`;
  }
  attrs = attrs
    .replace(/\swidth\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
    .replace(/\sheight\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
  attrs += ` width="${width}" height="${height}"`;

  safe = `<svg${attrs}>` + safe.slice(openTagMatch[0].length);
  return safe;
}
