import type {
  TranscriptSegment,
  VideoCustomization,
  VideoScene,
  VideoStyle,
} from '../types/podcast.ts';
import {
  buildSrtSubtitles,
  cleanDisplayTranscriptText,
  findActiveSceneIndex,
  findActiveSegmentIndex,
  getVideoDimensions,
  splitTextByKeywords,
} from './podcastUtils.ts';

export interface HostAvatarAssets {
  male: HTMLImageElement | null;
  female: HTMLImageElement | null;
}

export function loadHostAvatarAssets(): Promise<HostAvatarAssets> {
  const loadOne = (src: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      if (typeof Image === 'undefined') {
        resolve(null);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  return Promise.all([
    loadOne('/src/assets/images/host_male_avatar_1797421989748.jpg'),
    loadOne('/src/assets/images/host_female_avatar_1797421987672.jpg'),
  ]).then(([male, female]) => ({ male, female }));
}

interface StyleTheme {
  bgTop: string;
  bgBottom: string;
  cardBg: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  badgeBg: string;
  gridColor: string;
  isLight: boolean;
  sketchBorders: boolean;
  extruded3d: boolean;
}

function getStyleTheme(style: VideoStyle): StyleTheme {
  switch (style) {
    case 'whiteboard':
      return {
        bgTop: '#FCFBF7',
        bgBottom: '#F3EFE6',
        cardBg: '#FFFFFF',
        cardBorder: '#1E293B',
        textPrimary: '#0F172A',
        textSecondary: '#475569',
        badgeBg: '#E2E8F0',
        gridColor: 'rgba(100,116,139,0.16)',
        isLight: true,
        sketchBorders: true,
        extruded3d: false,
      };
    case 'cartoon':
      return {
        bgTop: '#EFF6FF',
        bgBottom: '#FEF9C3',
        cardBg: '#FFFFFF',
        cardBorder: '#1E293B',
        textPrimary: '#0F172A',
        textSecondary: '#334155',
        badgeBg: '#DBEAFE',
        gridColor: 'rgba(59,130,246,0.10)',
        isLight: true,
        sketchBorders: true,
        extruded3d: false,
      };
    case '3d-animation':
      return {
        bgTop: '#070B19',
        bgBottom: '#111936',
        cardBg: 'rgba(20, 29, 58, 0.92)',
        cardBorder: 'rgba(129, 140, 248, 0.55)',
        textPrimary: '#F8FAFC',
        textSecondary: '#CBD5E1',
        badgeBg: 'rgba(99, 102, 241, 0.25)',
        gridColor: 'rgba(99, 102, 241, 0.18)',
        isLight: false,
        sketchBorders: false,
        extruded3d: true,
      };
    case 'motion-graphics':
      return {
        bgTop: '#05070E',
        bgBottom: '#0D1323',
        cardBg: 'rgba(17, 24, 39, 0.92)',
        cardBorder: 'rgba(56, 189, 248, 0.45)',
        textPrimary: '#F8FAFC',
        textSecondary: '#94A3B8',
        badgeBg: 'rgba(14, 165, 233, 0.22)',
        gridColor: 'rgba(148, 163, 184, 0.09)',
        isLight: false,
        sketchBorders: false,
        extruded3d: false,
      };
    case 'realistic':
      return {
        bgTop: '#111217',
        bgBottom: '#1C1917',
        cardBg: 'rgba(28, 25, 23, 0.90)',
        cardBorder: 'rgba(214, 211, 209, 0.25)',
        textPrimary: '#FAF5F0',
        textSecondary: '#D6D3D1',
        badgeBg: 'rgba(245, 158, 11, 0.20)',
        gridColor: 'rgba(255, 255, 255, 0.04)',
        isLight: false,
        sketchBorders: false,
        extruded3d: false,
      };
    case '2d-animation':
    default:
      return {
        bgTop: '#0B1120',
        bgBottom: '#172036',
        cardBg: 'rgba(23, 32, 54, 0.92)',
        cardBorder: 'rgba(99, 102, 241, 0.42)',
        textPrimary: '#F8FAFC',
        textSecondary: '#CBD5E1',
        badgeBg: 'rgba(99, 102, 241, 0.22)',
        gridColor: 'rgba(99, 102, 241, 0.11)',
        isLight: false,
        sketchBorders: false,
        extruded3d: false,
      };
  }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  let truncated = false;

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length >= maxLines) {
        truncated = true;
        current = '';
        break;
      }
      current = words[i];
    }
  }
  if (lines.length < maxLines && current) {
    lines.push(current);
  }
  if (truncated && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (ctx.measureText(last + '…').width > maxWidth && last.length > 3) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  theme: StyleTheme,
  accent: string,
  highlighted = false
) {
  ctx.save();
  if (theme.extruded3d) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    roundRectPath(ctx, x + 6, y + 10, w, h, radius);
    ctx.fill();
  } else if (theme.sketchBorders) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    roundRectPath(ctx, x + 4, y + 5, w, h, radius);
    ctx.fill();
  }

  ctx.fillStyle = theme.cardBg;
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fill();

  ctx.lineWidth = theme.sketchBorders ? 2.5 : highlighted ? 2.5 : 1.5;
  ctx.strokeStyle = highlighted ? accent : theme.cardBorder;
  ctx.stroke();

  if (highlighted) {
    ctx.fillStyle = accent;
    roundRectPath(ctx, x, y, w, Math.max(4, Math.round(h * 0.05)), 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: StyleTheme,
  accent: string,
  timeSec: number
) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow
  const glowX = width * (0.72 + Math.sin(timeSec * 0.4) * 0.04);
  const glowY = height * 0.25;
  const rad = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, width * 0.55);
  rad.addColorStop(0, `${accent}24`);
  rad.addColorStop(1, 'transparent');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, width, height);

  // Grid or 3D perspective floor
  ctx.save();
  ctx.strokeStyle = theme.gridColor;
  ctx.lineWidth = 1;
  if (theme.extruded3d) {
    const horizonY = height * 0.62;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(width / 2 + i * (width * 0.06), horizonY);
      ctx.lineTo(width / 2 + i * (width * 0.22), height);
      ctx.stroke();
    }
    for (let r = 0; r < 6; r++) {
      const yy = horizonY + Math.pow(r / 5, 1.6) * (height - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(width, yy);
      ctx.stroke();
    }
  } else {
    const step = Math.max(28, Math.round(width / 26));
    for (let x = step; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = step; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawVisualStage(
  ctx: CanvasRenderingContext2D,
  scene: VideoScene,
  box: { x: number; y: number; w: number; h: number },
  theme: StyleTheme,
  progress: number,
  timeSec: number,
  isPortrait: boolean
) {
  const { x, y, w, h } = box;
  const accent = scene.accentColor || '#6366f1';
  const els = scene.elements.length > 0
    ? scene.elements
    : [{ label: scene.title, detail: scene.subtitle, stepNumber: 1 }];
  const scale = Math.min(w / 900, h / 460);
  const titlePx = Math.max(13, Math.round(18 * Math.max(scale, 0.72)));
  const bodyPx = Math.max(11, Math.round(14 * Math.max(scale, 0.72)));

  if (scene.visualKind === 'flowchart' || scene.visualKind === 'timeline') {
    const count = Math.min(els.length, 4);
    const vertical = isPortrait;
    const gap = Math.round(18 * scale);

    if (!vertical) {
      const cardW = (w - gap * (count - 1)) / count;
      const cardH = Math.min(h * 0.66, 250);
      const startY = y + (h - cardH) * 0.42;

      if (scene.visualKind === 'timeline') {
        const lineY = startY + cardH + 22;
        ctx.save();
        ctx.strokeStyle = theme.cardBorder;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + cardW * 0.5, lineY);
        ctx.lineTo(x + w - cardW * 0.5, lineY);
        ctx.stroke();

        ctx.strokeStyle = accent;
        ctx.beginPath();
        ctx.moveTo(x + cardW * 0.5, lineY);
        ctx.lineTo(
          x + cardW * 0.5 + (w - cardW) * Math.min(1, progress * 1.15),
          lineY
        );
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < count; i++) {
        const threshold = i / Math.max(count, 1);
        const reveal = Math.min(1, Math.max(0, (progress - threshold * 0.55) * 2.2));
        const cx = x + i * (cardW + gap);
        const cy = startY + (1 - reveal) * 16;

        ctx.save();
        ctx.globalAlpha = 0.35 + reveal * 0.65;
        drawCard(ctx, cx, cy, cardW, cardH, 14, theme, accent, reveal > 0.7);

        // Step badge
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(cx + 26, cy + 28, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${Math.max(12, Math.round(14 * scale))}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(els[i].stepNumber ?? i + 1), cx + 26, cy + 28);

        // Label + detail
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = theme.textPrimary;
        ctx.font = `700 ${titlePx}px Inter, system-ui, sans-serif`;
        const lblLines = wrapTextLines(ctx, els[i].label, cardW - 28, 2);
        lblLines.forEach((line, li) => {
          ctx.fillText(line, cx + 14, cy + 52 + li * (titlePx + 4));
        });

        ctx.fillStyle = theme.textSecondary;
        ctx.font = `500 ${bodyPx}px Inter, system-ui, sans-serif`;
        const detLines = wrapTextLines(ctx, els[i].detail, cardW - 28, 4);
        detLines.forEach((line, li) => {
          ctx.fillText(line, cx + 14, cy + 56 + lblLines.length * (titlePx + 4) + 6 + li * (bodyPx + 4));
        });
        ctx.restore();

        // Connector arrow for flowchart
        if (scene.visualKind === 'flowchart' && i < count - 1) {
          const ax1 = cx + cardW + 3;
          const ax2 = cx + cardW + gap - 4;
          const ay = cy + cardH * 0.5;
          ctx.save();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(ax1, ay);
          ctx.lineTo(ax2, ay);
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.moveTo(ax2, ay);
          ctx.lineTo(ax2 - 7, ay - 5);
          ctx.lineTo(ax2 - 7, ay + 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    } else {
      const cardH = Math.min(92, (h - gap * (count - 1)) / count);
      for (let i = 0; i < count; i++) {
        const cy = y + i * (cardH + gap);
        drawCard(ctx, x, cy, w, cardH, 12, theme, accent, i === Math.floor(progress * count));
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(x + 24, cy + cardH / 2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 13px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(els[i].stepNumber ?? i + 1), x + 24, cy + cardH / 2);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = theme.textPrimary;
        ctx.font = `700 ${titlePx}px Inter, system-ui, sans-serif`;
        ctx.fillText(els[i].label.slice(0, 42), x + 48, cy + 12);
        ctx.fillStyle = theme.textSecondary;
        ctx.font = `500 ${bodyPx}px Inter, system-ui, sans-serif`;
        const detLines = wrapTextLines(ctx, els[i].detail, w - 62, 2);
        detLines.forEach((line, li) => {
          ctx.fillText(line, x + 48, cy + 36 + li * (bodyPx + 3));
        });
      }
    }
    return;
  }

  if (scene.visualKind === 'map') {
    const globeR = Math.min(w, h) * (isPortrait ? 0.24 : 0.34);
    const gx = isPortrait ? x + w * 0.5 : x + w * 0.28;
    const gy = isPortrait ? y + globeR + 12 : y + h * 0.48;

    ctx.save();
    // Stylized illuminated globe/map disc
    const gGrad = ctx.createRadialGradient(gx - globeR * 0.3, gy - globeR * 0.3, 8, gx, gy, globeR);
    gGrad.addColorStop(0, `${accent}AA`);
    gGrad.addColorStop(1, theme.isLight ? '#1E3A8A' : '#0F172A');
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.arc(gx, gy, globeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Latitude & rotating meridian ellipses
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    for (let m = -1; m <= 1; m++) {
      ctx.beginPath();
      ctx.ellipse(gx, gy, Math.max(8, globeR * Math.abs(Math.sin(timeSec * 0.5 + m * 0.9))), globeR, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(gx - globeR, gy);
    ctx.lineTo(gx + globeR, gy);
    ctx.stroke();

    // Animated pins
    const pinCount = Math.min(3, els.length);
    for (let p = 0; p < pinCount; p++) {
      const ang = -0.8 + p * 0.95 + Math.sin(timeSec * 0.8 + p) * 0.08;
      const px = gx + Math.cos(ang) * globeR * 0.55;
      const py = gy + Math.sin(ang) * globeR * 0.42;
      const pulse = 6 + Math.sin(timeSec * 4 + p) * 2.5;
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245,158,11,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, pulse + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Location breakdown cards on the right / below
    const listX = isPortrait ? x : x + w * 0.52;
    const listW = isPortrait ? w : w * 0.48;
    const listY = isPortrait ? gy + globeR + 22 : y + 12;
    const itemCount = Math.min(els.length, 3);
    const itemH = Math.min(94, ((isPortrait ? y + h - listY : h - 24) - (itemCount - 1) * 12) / itemCount);

    for (let i = 0; i < itemCount; i++) {
      const cy = listY + i * (itemH + 12);
      drawCard(ctx, listX, cy, listW, itemH, 12, theme, accent, i === 0);
      ctx.fillStyle = theme.textPrimary;
      ctx.font = `700 ${titlePx}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(els[i].label, listX + 16, cy + 12);
      ctx.fillStyle = theme.textSecondary;
      ctx.font = `500 ${bodyPx}px Inter, system-ui, sans-serif`;
      wrapTextLines(ctx, els[i].detail, listW - 32, 2).forEach((ln, li) => {
        ctx.fillText(ln, listX + 16, cy + 36 + li * (bodyPx + 4));
      });
    }
    return;
  }

  if (scene.visualKind === 'scientific-demo' || scene.visualKind === 'historical-scene') {
    const demoW = isPortrait ? w : w * 0.42;
    const demoH = isPortrait ? h * 0.42 : h * 0.78;
    const dx = x;
    const dy = y + 8;
    drawCard(ctx, dx, dy, demoW, demoH, 16, theme, accent, true);

    const cx = dx + demoW / 2;
    const cy = dy + demoH / 2;

    ctx.save();
    if (scene.visualKind === 'scientific-demo') {
      // Animated orbital / wave / particle simulation
      const orbitR = Math.min(demoW, demoH) * 0.34;
      ctx.strokeStyle = `${accent}77`;
      ctx.lineWidth = 2;
      for (let o = 0; o < 3; o++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((o * Math.PI) / 3 + timeSec * 0.25);
        ctx.beginPath();
        ctx.ellipse(0, 0, orbitR, orbitR * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        const px = Math.cos(timeSec * (1.8 + o * 0.4) + o) * orbitR;
        const py = Math.sin(timeSec * (1.8 + o * 0.4) + o) * orbitR * 0.42;
        ctx.fillStyle = o === 0 ? '#38BDF8' : o === 1 ? '#34D399' : '#F59E0B';
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 14 + Math.sin(timeSec * 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Historical monument arch & glowing timeline seal
      const archW = Math.min(demoW * 0.56, 170);
      const archH = Math.min(demoH * 0.62, 160);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - archW / 2, cy + archH / 2);
      ctx.lineTo(cx - archW / 2, cy - archH * 0.1);
      ctx.arc(cx, cy - archH * 0.1, archW / 2, Math.PI, 0, false);
      ctx.lineTo(cx + archW / 2, cy + archH / 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
      ctx.fill();
      ctx.fillStyle = theme.textPrimary;
      ctx.font = `700 ${titlePx}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(scene.formulaOrFact?.slice(0, 18) || 'Historical Era', cx, cy + 12);
    }
    ctx.restore();

    const listX = isPortrait ? x : x + demoW + 20;
    const listW = isPortrait ? w : w - demoW - 20;
    const baseListY = isPortrait ? dy + demoH + 14 : dy;
    const availH = isPortrait ? y + h - baseListY : demoH;
    const count = Math.min(els.length, 3);
    const cardH = Math.min(96, (availH - (count - 1) * 12) / count);
    const stackH = count * cardH + (count - 1) * 12;
    const listY = baseListY + (isPortrait ? 0 : Math.max(0, (availH - stackH) / 2));

    for (let i = 0; i < count; i++) {
      const cyCard = listY + i * (cardH + 12);
      drawCard(ctx, listX, cyCard, listW, cardH, 12, theme, accent, i === Math.floor(progress * count));
      ctx.fillStyle = theme.textPrimary;
      ctx.font = `700 ${titlePx}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(els[i].label, listX + 16, cyCard + 12);
      ctx.fillStyle = theme.textSecondary;
      ctx.font = `500 ${bodyPx}px Inter, system-ui, sans-serif`;
      wrapTextLines(ctx, els[i].detail, listW - 32, 2).forEach((ln, li) => {
        ctx.fillText(ln, listX + 16, cyCard + 36 + li * (bodyPx + 4));
      });
    }
    return;
  }

  if (scene.visualKind === 'definition-card' || scene.visualKind === 'question-step') {
    const isQuestion = scene.visualKind === 'question-step';
    const topBannerH = Math.min(108, h * 0.30);
    drawCard(ctx, x, y + 4, w, topBannerH, 14, theme, accent, true);

    ctx.fillStyle = accent;
    ctx.font = `700 12px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      isQuestion ? 'STEP-BY-STEP SOLUTION' : (scene.definitionTerm || 'KEY DEFINITION').toUpperCase(),
      x + 18,
      y + 16
    );

    ctx.fillStyle = theme.textPrimary;
    ctx.font = `600 ${titlePx}px Inter, system-ui, sans-serif`;
    const mainDef =
      scene.definitionText || scene.subtitle || scene.visualInstruction || scene.title;
    wrapTextLines(ctx, mainDef, w - 36, 2).forEach((ln, li) => {
      ctx.fillText(ln, x + 18, y + 38 + li * (titlePx + 5));
    });

    const stepsY = y + topBannerH + 16;
    const count = Math.min(els.length, isPortrait ? 3 : 4);
    const stepH = Math.min(72, (y + h - stepsY - (count - 1) * 10) / count);
    const activeIdx = Math.min(count - 1, Math.floor(progress * count));

    for (let i = 0; i < count; i++) {
      const sy = stepsY + i * (stepH + 10);
      const unlocked = i <= activeIdx || progress > 0.85;
      ctx.save();
      ctx.globalAlpha = unlocked ? 1 : 0.45;
      drawCard(ctx, x, sy, w, stepH, 12, theme, accent, i === activeIdx);

      ctx.fillStyle = i === activeIdx ? accent : theme.badgeBg;
      ctx.beginPath();
      ctx.arc(x + 26, sy + stepH / 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i === activeIdx ? '#FFFFFF' : theme.textPrimary;
      ctx.font = '700 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(els[i].stepNumber ?? i + 1), x + 26, sy + stepH / 2);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = theme.textPrimary;
      ctx.font = `700 ${Math.max(13, titlePx - 1)}px Inter, system-ui, sans-serif`;
      ctx.fillText(els[i].label, x + 50, sy + 11);
      ctx.fillStyle = theme.textSecondary;
      ctx.font = `500 ${bodyPx}px Inter, system-ui, sans-serif`;
      wrapTextLines(ctx, els[i].detail, w - 66, 2).forEach((ln, li) => {
        ctx.fillText(ln, x + 50, sy + 33 + li * (bodyPx + 3));
      });
      ctx.restore();
    }
    return;
  }

  // Default: 'diagram' or 'summary-takeaways' (connected hub or clean 2x2 visual grid)
  const count = Math.min(els.length, 4);
  if (scene.visualKind === 'diagram' && !isPortrait && count >= 2) {
    const centerW = Math.min(240, w * 0.28);
    const centerH = 96;
    const cx = x + w / 2 - centerW / 2;
    const cy = y + h / 2 - centerH / 2;

    const slots = [
      { bx: x + 6, by: y + 10 },
      { bx: x + w - centerW - 6, by: y + 10 },
      { bx: x + 6, by: y + h - centerH - 18 },
      { bx: x + w - centerW - 6, by: y + h - centerH - 18 },
    ];

    // Animated connector lines
    for (let i = 0; i < count; i++) {
      const s = slots[i];
      const sx = s.bx + centerW / 2;
      const sy = s.by + centerH / 2;
      const mx = cx + centerW / 2;
      const my = cy + centerH / 2;

      ctx.save();
      ctx.strokeStyle = `${accent}99`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      const t = (timeSec * 0.7 + i * 0.25) % 1;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(mx + (sx - mx) * t, my + (sy - my) * t, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawCard(ctx, s.bx, s.by, centerW, centerH, 12, theme, accent, i === Math.floor(progress * count));
      ctx.fillStyle = theme.textPrimary;
      ctx.font = `700 ${Math.max(12, titlePx - 2)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(els[i].label.slice(0, 26), s.bx + 12, s.by + 12);
      ctx.fillStyle = theme.textSecondary;
      ctx.font = `500 ${Math.max(11, bodyPx - 1)}px Inter, system-ui, sans-serif`;
      wrapTextLines(ctx, els[i].detail, centerW - 24, 3).forEach((ln, li) => {
        ctx.fillText(ln, s.bx + 12, s.by + 34 + li * (bodyPx + 2));
      });
    }

    drawCard(ctx, cx, cy, centerW, centerH, 16, theme, accent, true);
    ctx.fillStyle = accent;
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('CORE CONCEPT', cx + centerW / 2, cy + 14);
    ctx.fillStyle = theme.textPrimary;
    ctx.font = `700 ${Math.max(13, titlePx - 1)}px Inter, system-ui, sans-serif`;
    wrapTextLines(ctx, scene.title, centerW - 24, 2).forEach((ln, li) => {
      ctx.fillText(ln, cx + centerW / 2, cy + 36 + li * (titlePx + 3));
    });
  } else {
    const cols = isPortrait ? 1 : 2;
    const rows = Math.ceil(count / cols);
    const gap = 14;
    const cardW = (w - gap * (cols - 1)) / cols;
    const cardH = Math.min(115, (h - gap * (rows - 1)) / rows);

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const bx = x + col * (cardW + gap);
      const by = y + row * (cardH + gap);
      drawCard(ctx, bx, by, cardW, cardH, 12, theme, accent, i === Math.floor(progress * count));
      ctx.fillStyle = theme.textPrimary;
      ctx.font = `700 ${titlePx}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(els[i].label, bx + 14, by + 12);
      ctx.fillStyle = theme.textSecondary;
      ctx.font = `500 ${bodyPx}px Inter, system-ui, sans-serif`;
      wrapTextLines(ctx, els[i].detail, cardW - 28, 3).forEach((ln, li) => {
        ctx.fillText(ln, bx + 14, by + 36 + li * (bodyPx + 3));
      });
    }
  }
}

function drawPresenterCharacter(
  ctx: CanvasRenderingContext2D,
  opts: {
    name: string;
    role: 'male' | 'female';
    x: number;
    y: number;
    radius: number;
    isSpeaking: boolean;
    amplitude: number;
    mood: VideoScene['speakerMood'];
    avatarImg: HTMLImageElement | null;
    theme: StyleTheme;
    timeSec: number;
  }
) {
  const { name, role, x, y, radius, isSpeaking, amplitude, avatarImg, theme, timeSec } = opts;
  const ringColor = role === 'male' ? '#6366F1' : '#EC4899';
  const bob = isSpeaking ? Math.sin(timeSec * 8) * 2.5 : Math.sin(timeSec * 1.8) * 0.8;
  const cy = y + bob;

  ctx.save();
  // Animated speaking aura rings
  if (isSpeaking) {
    const pulse = radius + 6 + amplitude * 10 + Math.sin(timeSec * 12) * 2;
    ctx.strokeStyle = `${ringColor}88`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, cy, pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stylized presenter shoulders / lapel
  ctx.fillStyle = role === 'male' ? '#312E81' : '#831843';
  roundRectPath(ctx, x - radius * 0.95, cy + radius * 0.65, radius * 1.9, radius * 0.8, 12);
  ctx.fill();

  // Animated gesturing hand while speaking
  if (isSpeaking) {
    const handAngle = Math.sin(timeSec * 6.5) * 0.35;
    ctx.save();
    ctx.translate(x + (role === 'male' ? radius * 0.85 : -radius * 0.85), cy + radius * 0.72);
    ctx.rotate(handAngle);
    ctx.fillStyle = role === 'male' ? '#D97706' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, -radius * 0.25, Math.max(5, radius * 0.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Circular portrait frame
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
    ctx.drawImage(avatarImg, x - radius, cy - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = ringColor;
    ctx.fillRect(x - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(radius * 0.85)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name[0], x, cy);
  }
  ctx.restore();

  ctx.strokeStyle = isSpeaking ? ringColor : theme.cardBorder;
  ctx.lineWidth = isSpeaking ? 3.5 : 2;
  ctx.beginPath();
  ctx.arc(x, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Lip-sync equalizer badge at chin when speaking
  if (isSpeaking) {
    const bars = 5;
    const bw = 3;
    const gap = 2;
    const totalW = bars * bw + (bars - 1) * gap;
    const bx = x - totalW / 2;
    const by = cy + radius - 6;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRectPath(ctx, bx - 6, by - 7, totalW + 12, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#34D399';
    for (let b = 0; b < bars; b++) {
      const bh = 3 + Math.abs(Math.sin(timeSec * 15 + b * 1.1)) * (5 + amplitude * 5);
      ctx.fillRect(bx + b * (bw + gap), by - bh / 2, bw, bh);
    }
  }

  // Nameplate pill
  const labelW = Math.max(76, radius * 2.1);
  ctx.fillStyle = theme.isLight ? 'rgba(15, 23, 42, 0.90)' : 'rgba(15, 23, 42, 0.92)';
  roundRectPath(ctx, x - labelW / 2, cy + radius + 12, labelW, 20, 10);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, x, cy + radius + 22);

  ctx.restore();
}

function drawSubtitlesBar(
  ctx: CanvasRenderingContext2D,
  segment: TranscriptSegment,
  keywords: string[],
  width: number,
  height: number,
  isPortrait: boolean
) {
  const clean = cleanDisplayTranscriptText(segment.text);
  const barW = Math.min(width - 40, isPortrait ? width - 28 : width * 0.74);
  const bx = (width - barW) / 2;
  const fontPx = isPortrait ? 13 : 14;

  ctx.save();
  ctx.font = `600 ${fontPx}px Inter, system-ui, sans-serif`;
  const fullLine = `${segment.hostName}: ${clean}`;
  const lines = wrapTextLines(ctx, fullLine, barW - 32, 3);
  const barH = lines.length * (fontPx + 5) + 18;
  const by = height - barH - (isPortrait ? 14 : 16);

  ctx.fillStyle = 'rgba(9, 13, 25, 0.90)';
  roundRectPath(ctx, bx, by, barW, barH, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  lines.forEach((line, li) => {
    const tokens = splitTextByKeywords(line, keywords);
    const totalLineWidth = ctx.measureText(line).width;
    let cursorX = bx + (barW - totalLineWidth) / 2;
    const ly = by + 10 + li * (fontPx + 6);

    for (const token of tokens) {
      ctx.fillStyle = token.highlighted ? '#FBBF24' : '#F8FAFC';
      ctx.fillText(token.text, cursorX, ly);
      cursorX += ctx.measureText(token.text).width;
    }
  });
  ctx.restore();
}

export interface RenderFrameParams {
  width: number;
  height: number;
  currentTimeSec: number;
  title: string;
  scenes: VideoScene[];
  transcript: TranscriptSegment[];
  videoCustomization: VideoCustomization;
  hostsCount: 1 | 2;
  voiceType: 'male' | 'female';
  avatars?: HostAvatarAssets;
  showSubtitles: boolean;
  audioAmplitude?: number;
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  params: RenderFrameParams
): void {
  const {
    width,
    height,
    currentTimeSec,
    title,
    scenes,
    transcript,
    videoCustomization,
    hostsCount,
    voiceType,
    avatars,
    showSubtitles,
    audioAmplitude = 0.55,
  } = params;

  const isPortrait = height > width;
  const theme = getStyleTheme(videoCustomization.style);
  const activeSceneIdx = Math.max(0, findActiveSceneIndex(scenes, currentTimeSec));
  const scene: VideoScene = scenes[activeSceneIdx] || {
    id: 'fallback',
    sceneIndex: 0,
    title,
    subtitle: 'AI Animated Learning Lesson',
    visualKind: 'diagram',
    visualInstruction: '',
    startTimeSec: 0,
    endTimeSec: 60,
    keywords: [],
    elements: [{ label: title, detail: 'Synchronized explanation', stepNumber: 1 }],
    speakerMood: 'explaining',
    accentColor: '#6366f1',
  };

  const sceneDur = Math.max(0.25, scene.endTimeSec - scene.startTimeSec);
  const sceneProgress = Math.min(1, Math.max(0, (currentTimeSec - scene.startTimeSec) / sceneDur));
  const activeSegIdx = findActiveSegmentIndex(transcript, currentTimeSec);
  const activeSeg = activeSegIdx >= 0 ? transcript[activeSegIdx] : null;
  const accent = scene.accentColor || '#6366f1';

  drawBackground(ctx, width, height, theme, accent, currentTimeSec);

  const padX = Math.round(width * 0.045);
  const topY = Math.round(height * 0.045);

  // Header metadata + scene title
  ctx.save();
  ctx.fillStyle = theme.badgeBg;
  const pillText = `SCENE ${activeSceneIdx + 1}/${Math.max(scenes.length, 1)} · ${scene.visualKind.replace('-', ' ').toUpperCase()}`;
  ctx.font = '700 11px Inter, system-ui, sans-serif';
  const pillW = ctx.measureText(pillText).width + 20;
  roundRectPath(ctx, padX, topY, pillW, 24, 12);
  ctx.fill();
  ctx.fillStyle = theme.isLight ? '#1E293B' : '#E2E8F0';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, padX + 10, topY + 12);

  if (scene.formulaOrFact) {
    ctx.font = '600 12px monospace';
    const factText = scene.formulaOrFact.slice(0, 44);
    const factW = ctx.measureText(factText).width + 20;
    if (padX + pillW + factW + 16 < width - padX) {
      ctx.fillStyle = `${accent}28`;
      roundRectPath(ctx, width - padX - factW, topY, factW, 24, 8);
      ctx.fill();
      ctx.fillStyle = theme.isLight ? '#0F172A' : '#FDE68A';
      ctx.fillText(factText, width - padX - factW + 10, topY + 12);
    }
  }

  const headingPx = isPortrait ? 21 : Math.max(20, Math.round(width * 0.024));
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `800 ${headingPx}px Inter, system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText(scene.title.slice(0, isPortrait ? 38 : 64), padX, topY + 34);

  if (scene.subtitle) {
    ctx.fillStyle = theme.textSecondary;
    ctx.font = `500 ${Math.max(12, Math.round(headingPx * 0.6))}px Inter, system-ui, sans-serif`;
    ctx.fillText(scene.subtitle.slice(0, isPortrait ? 48 : 88), padX, topY + 38 + headingPx);
  }
  ctx.restore();

  // Visual stage bounding box (reserves bottom room for presenters + subtitles)
  const bottomReserve = showSubtitles
    ? videoCustomization.showPresenters
      ? isPortrait
        ? 190
        : 146
      : 92
    : videoCustomization.showPresenters
      ? isPortrait
        ? 135
        : 108
      : 28;

  const stageTop = topY + 72 + headingPx;
  const stageHeight = Math.max(180, height - stageTop - bottomReserve);

  drawVisualStage(
    ctx,
    scene,
    {
      x: padX,
      y: stageTop,
      w: width - padX * 2,
      h: stageHeight,
    },
    theme,
    sceneProgress,
    currentTimeSec,
    isPortrait
  );

  // Presenter characters
  if (videoCustomization.showPresenters) {
    const presenterRadius = isPortrait ? 28 : Math.max(26, Math.round(height * 0.048));
    const presenterY = height - (showSubtitles ? (isPortrait ? 118 : 74) : 54);
    const showMale = hostsCount === 2 || voiceType === 'male';
    const showFemale = hostsCount === 2 || voiceType === 'female';

    if (showMale) {
      drawPresenterCharacter(ctx, {
        name: 'Rajesh',
        role: 'male',
        x: padX + presenterRadius + 8,
        y: presenterY,
        radius: presenterRadius,
        isSpeaking: activeSeg?.speaker === 'Host 1',
        amplitude: audioAmplitude,
        mood: scene.speakerMood,
        avatarImg: avatars?.male ?? null,
        theme,
        timeSec: currentTimeSec,
      });
    }
    if (showFemale) {
      drawPresenterCharacter(ctx, {
        name: 'Ananya',
        role: 'female',
        x: width - padX - presenterRadius - 8,
        y: presenterY,
        radius: presenterRadius,
        isSpeaking: activeSeg?.speaker === 'Host 2',
        amplitude: audioAmplitude,
        mood: scene.speakerMood,
        avatarImg: avatars?.female ?? null,
        theme,
        timeSec: currentTimeSec,
      });
    }
  }

  // Optional synchronized subtitles with highlighted keywords
  if (showSubtitles && activeSeg) {
    drawSubtitlesBar(ctx, activeSeg, scene.keywords, width, height, isPortrait);
  }
}

export interface GeneratedPlateBundle {
  blobs: Blob[];
  durationsSec: number[];
  width: number;
  height: number;
  srtSubtitles: string;
}

export async function generateSceneAnimationPlates(params: {
  title: string;
  scenes: VideoScene[];
  transcript: TranscriptSegment[];
  videoCustomization: VideoCustomization;
  hostsCount: 1 | 2;
  voiceType: 'male' | 'female';
  totalDurationSec: number;
  onProgress?: (pct: number, detail: string) => void;
}): Promise<GeneratedPlateBundle> {
  const {
    title,
    scenes,
    transcript,
    videoCustomization,
    hostsCount,
    voiceType,
    totalDurationSec,
    onProgress,
  } = params;

  const { width, height } = getVideoDimensions(
    videoCustomization.quality,
    videoCustomization.aspectRatio
  );
  // Render MP4 plates at capped crisp encoding resolution up to 1280x720 / 720x1280 (scales smoothly in FFmpeg)
  const renderScale = videoCustomization.quality === '1080p' ? 0.6667 : 1;
  const plateW = Math.max(320, Math.round((width * renderScale) / 2) * 2);
  const plateH = Math.max(320, Math.round((height * renderScale) / 2) * 2);

  const canvas = document.createElement('canvas');
  canvas.width = plateW;
  canvas.height = plateH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas for video export.');
  }

  const avatars = await loadHostAvatarAssets();

  // Sample evenly across totalDurationSec (up to 72 animated progression plates for smooth fast export)
  const targetPlates = Math.min(72, Math.max(scenes.length * 3, transcript.length * 2, 16));
  const sliceDur = Math.max(0.25, totalDurationSec / targetPlates);

  const blobs: Blob[] = [];
  const durationsSec: number[] = [];

  for (let i = 0; i < targetPlates; i++) {
    const sampleTime = Math.min(totalDurationSec - 0.05, (i + 0.35) * sliceDur);
    renderVideoFrame(ctx, {
      width: plateW,
      height: plateH,
      currentTimeSec: Math.max(0, sampleTime),
      title,
      scenes,
      transcript,
      videoCustomization,
      hostsCount,
      voiceType,
      avatars,
      showSubtitles: false, // Burned soft mov_text subtitles allow toggling CC in downloaded MP4 players!
      audioAmplitude: 0.6,
    });

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode animation plate.'))),
        'image/jpeg',
        0.86
      );
    });
    blobs.push(blob);
    durationsSec.push(Number(sliceDur.toFixed(3)));

    if (onProgress && (i % 6 === 0 || i === targetPlates - 1)) {
      onProgress(
        Math.round(((i + 1) / targetPlates) * 100),
        `Compositing animation plate ${i + 1} of ${targetPlates}`
      );
    }
  }

  return {
    blobs,
    durationsSec,
    width,
    height,
    srtSubtitles: buildSrtSubtitles(transcript),
  };
}
