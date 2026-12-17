import type { ImageAspectRatio, ImageStyleId } from '../types/podcast.ts';

export interface ImageGenerationStageInfo {
  percent: number;
  stageLabel: string;
  detail: string;
  blurPx: number;
  revealOpacity: number;
}

export interface FormattedImageNotice {
  title: string;
  summary: string;
  actionHint: string;
  isQuotaOrBilling: boolean;
  canQuickRetry: boolean;
}

export function clampInflightImagePercent(rawPercent: number): number {
  if (!Number.isFinite(rawPercent)) return 4;
  return Math.min(92, Math.max(2, Math.round(rawPercent)));
}

export function computeSmoothNextPercent(currentPercent: number, targetPercent: number): number {
  const safeCurrent = Math.min(100, Math.max(0, Math.round(currentPercent)));
  const safeTarget = Math.min(100, Math.max(0, Math.round(targetPercent)));
  if (safeTarget <= safeCurrent) return safeCurrent;
  const delta = safeTarget - safeCurrent;
  const step = Math.max(1, Math.ceil(delta * 0.45));
  return Math.min(safeTarget, safeCurrent + step);
}

export function getImageStageForPercent(
  rawPercent: number,
  options?: {
    count?: number;
    style?: ImageStyleId;
    mode?: 'generate' | 'edit' | 'similar';
    completedCount?: number;
  }
): ImageGenerationStageInfo {
  const percent = Math.min(100, Math.max(0, Math.round(rawPercent)));
  const count = Math.max(1, options?.count ?? 1);
  const style = options?.style ?? 'Realistic';
  const mode = options?.mode ?? 'generate';
  const completedCount = Math.min(count, Math.max(0, options?.completedCount ?? 0));

  const verbPrefix =
    mode === 'edit' ? 'Applying edits' : mode === 'similar' ? 'Creating variation' : 'Generating';

  let stageLabel = 'Preparing canvas';
  let detail = `${verbPrefix} ${count > 1 ? `${count} ${style} images` : `${style} artwork`}...`;

  if (percent >= 100) {
    stageLabel = 'Completed';
    detail = 'Image ready in your Generated Canvas.';
  } else if (percent >= 84) {
    stageLabel = 'Finalizing details';
    detail =
      count > 1 && completedCount > 0
        ? `Finishing high-resolution render (${completedCount}/${count} ready)...`
        : 'Sharpening edges, textures, and color balance...';
  } else if (percent >= 58) {
    stageLabel = 'Rendering lighting & detail';
    detail =
      count > 1 && completedCount > 0
        ? `Rendered ${completedCount} of ${count} images, refining remaining frames...`
        : `Building ${style} textures, depth, and highlights...`;
  } else if (percent >= 30) {
    stageLabel = 'Composing scene';
    detail = `Laying out core subject, geometry, and ${style} composition...`;
  } else if (percent >= 10) {
    stageLabel = 'Analyzing prompt';
    detail = 'Interpreting prompt cues, style direction, and aspect ratio...';
  }

  const blurPx = percent >= 100 ? 0 : Math.max(2, Math.round(((100 - percent) / 100) * 26));
  const revealOpacity =
    percent >= 100 ? 1 : Number((0.28 + (percent / 100) * 0.62).toFixed(2));

  return {
    percent,
    stageLabel,
    detail,
    blurPx,
    revealOpacity,
  };
}

export function getCanvasAspectContainerClass(aspectRatio: ImageAspectRatio): string {
  switch (aspectRatio) {
    case '16:9':
      return 'aspect-video w-full';
    case '9:16':
      return 'aspect-[9/16] w-full max-w-[300px] mx-auto';
    case '4:3':
      return 'aspect-[4/3] w-full max-w-[520px] mx-auto';
    case '1:1':
    default:
      return 'aspect-square w-full max-w-[440px] mx-auto';
  }
}

export function formatImageNoticeInfo(
  rawMessage: string,
  requiresPaidKey = false
): FormattedImageNotice {
  const normalized = (rawMessage || '').trim();
  const lower = normalized.toLowerCase();

  const isBillingOrQuota =
    requiresPaidKey ||
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted') ||
    lower.includes('billing') ||
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key');

  const isDailyOrPaidWall =
    lower.includes('billing') ||
    lower.includes('paid') ||
    lower.includes('per day') ||
    lower.includes('limit: 0') ||
    lower.includes('free_tier') ||
    lower.includes('permission_denied') ||
    lower.includes('403');

  if (isBillingOrQuota) {
    return {
      title: isDailyOrPaidWall ? 'Billing-Enabled API Key Required' : 'Image Quota / Rate Limit Reached',
      summary:
        normalized ||
        'Gemini image models reached their quota limit for the active key.',
      actionHint:
        'Open AI Studio Settings > Secrets to attach a billing-enabled GEMINI_API_KEY (keys pasted in chat or UI cannot override server Secrets). If this was a brief burst limit, wait a few seconds and click Retry.',
      isQuotaOrBilling: true,
      canQuickRetry: !lower.includes('api_key_invalid') && !lower.includes('not configured'),
    };
  }

  return {
    title: 'Image Generation Notice',
    summary: normalized || 'Unable to generate image right now. Please try again.',
    actionHint: 'Adjust your prompt or click Retry to run the generation again.',
    isQuotaOrBilling: false,
    canQuickRetry: true,
  };
}
