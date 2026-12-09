import { waitForFontsReady } from '../../lib/fontLoader';
import type { TaskFont } from '../../types';
import { QUOTE_CARD_TEMPLATES, type QuoteCardTemplateId } from './quoteCardCatalog';

const CARD_W = 1080;
const CARD_H = 1350;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string
) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPaperSpeckles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seedOffset: number,
  darkColor: string,
  lightColor: string,
  count = 1400
) {
  let seed = 1337 + seedOffset * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const size = 1 + rand() * 3.5;
    ctx.fillStyle = i % 2 === 0 ? darkColor : lightColor;
    ctx.fillRect(x, y, size, size);
  }
}

function drawWatermark(ctx: CanvasRenderingContext2D, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = '500 24px "DM Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('unprocrastinate', CARD_W / 2, CARD_H - 54);
  ctx.restore();
}

function pickKeyword(text: string, preferred?: string): string {
  if (preferred && text.toLowerCase().includes(preferred.toLowerCase())) {
    return preferred.toLowerCase();
  }
  const words = text
    .replace(/[^\w\s'-]/g, '')
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  return (words[Math.floor(words.length / 2)] || '').toLowerCase();
}

export async function renderQuoteCardBlob(params: {
  text: string;
  templateId: QuoteCardTemplateId;
  smallLead?: string;
  highlightWord?: string;
  author?: string | null;
}): Promise<Blob> {
  const { text, templateId, smallLead, highlightWord, author } = params;
  const meta =
    QUOTE_CARD_TEMPLATES.find((t) => t.id === templateId) ?? QUOTE_CARD_TEMPLATES[0];

  const fontsToWait: TaskFont[] = [meta.font];
  if (meta.secondaryFont) fontsToWait.push(meta.secondaryFont);
  await waitForFontsReady([...fontsToWait, 'Caveat', 'Playfair Display', 'Patrick Hand', 'Space Mono']);

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  ctx.textBaseline = 'alphabetic';

  switch (templateId) {
    case 'kraft-sparkle': {
      const grad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
      grad.addColorStop(0, '#D4B48C');
      grad.addColorStop(0.45, '#C49F73');
      grad.addColorStop(1, '#B68E5E');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Subtle crumpled fold lines
      ctx.strokeStyle = 'rgba(72, 48, 28, 0.14)';
      ctx.lineWidth = 3;
      const folds = [
        [0, 240, 520, 480, 1080, 310],
        [0, 820, 420, 690, 1080, 960],
        [240, 0, 480, 620, 310, 1350],
        [790, 0, 630, 540, 890, 1350],
      ];
      for (const [x1, y1, cx1, cy1, x2, y2] of folds) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(cx1, cy1, x2, y2);
        ctx.stroke();
      }
      drawPaperSpeckles(ctx, CARD_W, CARD_H, 11, 'rgba(63,41,43,0.08)', 'rgba(255,248,225,0.12)', 1800);

      drawFourPointStar(ctx, 210, 260, 44, 14, '#1B4332');
      drawFourPointStar(ctx, CARD_W - 200, CARD_H - 280, 36, 11, '#1B4332');

      ctx.fillStyle = '#1B4332';
      ctx.textAlign = 'center';
      ctx.font = '700 66px "Playfair Display", Georgia, serif';
      const lines = wrapLines(ctx, text, CARD_W - 220);
      const lh = 88;
      const sy = (CARD_H - lines.length * lh) / 2 + 30;
      lines.forEach((l, i) => ctx.fillText(l, CARD_W / 2, sy + i * lh));

      if (author) {
        ctx.font = '500 28px "DM Mono", monospace';
        ctx.fillText(`— ${author}`, CARD_W / 2, sy + lines.length * lh + 50);
      }
      drawWatermark(ctx, 'rgba(27, 67, 50, 0.72)');
      break;
    }

    case 'grass-motion': {
      const base = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
      base.addColorStop(0, '#133A26');
      base.addColorStop(0.5, '#1F5C3B');
      base.addColorStop(1, '#0F2E1E');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Motion blur radial blooms
      const blobs = [
        [240, 280, 520, 'rgba(116, 198, 157, 0.42)'],
        [860, 640, 560, 'rgba(82, 183, 136, 0.36)'],
        [360, 1080, 500, 'rgba(149, 213, 178, 0.28)'],
      ] as const;
      for (const [bx, by, br, col] of blobs) {
        const rg = ctx.createRadialGradient(bx, by, 20, bx, by, br);
        rg.addColorStop(0, col);
        rg.addColorStop(1, 'rgba(19, 58, 38, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, CARD_W, CARD_H);
      }
      // Directional motion streaks
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 255, 175, 0.04)' : 'rgba(167, 243, 208, 0.05)';
        ctx.fillRect(0, i * 56, CARD_W, 24);
      }

      ctx.fillStyle = '#FEFFAF';
      ctx.textAlign = 'left';
      const lead = (smallLead || 'reminder:').toLowerCase();
      ctx.font = '600 34px "Poppins", sans-serif';
      ctx.fillText(lead, 110, 410);

      ctx.font = '800 72px "Bricolage Grotesque", sans-serif';
      const lines = wrapLines(ctx, text, CARD_W - 220);
      lines.forEach((l, i) => ctx.fillText(l, 110, 510 + i * 90));

      if (author) {
        ctx.font = '500 26px "DM Mono", monospace';
        ctx.fillStyle = 'rgba(254, 255, 175, 0.85)';
        ctx.fillText(`— ${author}`, 110, 540 + lines.length * 90);
      }
      drawWatermark(ctx, 'rgba(254, 255, 175, 0.72)');
      break;
    }

    case 'washi-note': {
      ctx.fillStyle = '#FAF5E4';
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Soft paper card inset
      drawRoundedRect(ctx, 90, 140, CARD_W - 180, CARD_H - 280, 32);
      ctx.fillStyle = '#FFFDF5';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(63, 41, 43, 0.25)';
      ctx.stroke();

      // Washi tape strip across top
      ctx.save();
      ctx.translate(CARD_W / 2, 138);
      ctx.rotate(-0.045);
      ctx.fillStyle = 'rgba(244, 162, 208, 0.72)';
      ctx.fillRect(-190, -34, 380, 68);
      ctx.strokeStyle = 'rgba(205, 189, 255, 0.8)';
      ctx.lineWidth = 6;
      for (let x = -170; x < 170; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, -34);
        ctx.lineTo(x + 14, 34);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#3F292B';
      ctx.textAlign = 'center';
      ctx.font = '700 76px "Caveat", cursive';
      const lines = wrapLines(ctx, text, CARD_W - 280);
      const lh = 94;
      const sy = (CARD_H - lines.length * lh) / 2 + 25;
      lines.forEach((l, i) => ctx.fillText(l, CARD_W / 2, sy + i * lh));

      if (author) {
        ctx.font = '500 28px "DM Mono", monospace';
        ctx.fillStyle = 'rgba(63, 41, 43, 0.72)';
        ctx.fillText(`— ${author}`, CARD_W / 2, sy + lines.length * lh + 54);
      }
      drawWatermark(ctx, 'rgba(63, 41, 43, 0.65)');
      break;
    }

    case 'dark-academia': {
      const grad = ctx.createRadialGradient(CARD_W / 2, CARD_H / 2, 120, CARD_W / 2, CARD_H / 2, 820);
      grad.addColorStop(0, '#36221D');
      grad.addColorStop(1, '#1A0F0D');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Ornate double gold border
      ctx.strokeStyle = 'rgba(230, 198, 124, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(72, 72, CARD_W - 144, CARD_H - 144);
      ctx.strokeStyle = 'rgba(230, 198, 124, 0.25)';
      ctx.strokeRect(92, 92, CARD_W - 184, CARD_H - 184);

      ctx.fillStyle = '#E6C67C';
      ctx.textAlign = 'center';
      ctx.font = '500 26px "DM Mono", monospace';
      ctx.fillText('✦  EX LIBRIS  ✦', CARD_W / 2, 210);

      ctx.font = '700 66px "DM Serif Display", Georgia, serif';
      const lines = wrapLines(ctx, `“${text}”`, CARD_W - 260);
      const lh = 86;
      const sy = (CARD_H - lines.length * lh) / 2 + 20;
      lines.forEach((l, i) => ctx.fillText(l, CARD_W / 2, sy + i * lh));

      if (author) {
        ctx.font = '500 26px "DM Mono", monospace';
        ctx.fillStyle = 'rgba(230, 198, 124, 0.8)';
        ctx.fillText(`— ${author}`, CARD_W / 2, sy + lines.length * lh + 56);
      }
      drawWatermark(ctx, 'rgba(230, 198, 124, 0.68)');
      break;
    }

    case 'y2k-chrome': {
      const grad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
      grad.addColorStop(0, '#E8EDFF');
      grad.addColorStop(0.28, '#B8C4F8');
      grad.addColorStop(0.55, '#F5F7FF');
      grad.addColorStop(0.78, '#EBC6F2');
      grad.addColorStop(1, '#9EB8E8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Chrome halo rings
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(CARD_W / 2, CARD_H / 2, 430, 220, -0.35, 0, Math.PI * 2);
      ctx.stroke();

      drawFourPointStar(ctx, 190, 240, 48, 13, '#3F292B');
      drawFourPointStar(ctx, CARD_W - 190, 290, 32, 10, '#FFFFFF');
      drawFourPointStar(ctx, CARD_W - 210, CARD_H - 250, 46, 13, '#3F292B');

      ctx.fillStyle = '#2B1F3A';
      ctx.textAlign = 'center';
      ctx.font = '700 66px "Righteous", sans-serif';
      const lines = wrapLines(ctx, text, CARD_W - 210);
      const lh = 84;
      const sy = (CARD_H - lines.length * lh) / 2 + 24;
      lines.forEach((l, i) => ctx.fillText(l, CARD_W / 2, sy + i * lh));

      if (author) {
        ctx.font = '500 26px "DM Mono", monospace';
        ctx.fillText(`— ${author}`, CARD_W / 2, sy + lines.length * lh + 50);
      }
      drawWatermark(ctx, 'rgba(43, 31, 58, 0.72)');
      break;
    }

    case 'pastel-aura': {
      ctx.fillStyle = '#FFF3F8';
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      const orbs = [
        [240, 340, 500, 'rgba(255, 189, 197, 0.75)'],
        [820, 420, 520, 'rgba(205, 189, 255, 0.78)'],
        [520, 960, 540, 'rgba(202, 209, 131, 0.55)'],
      ] as const;
      for (const [ox, oy, or, col] of orbs) {
        const rg = ctx.createRadialGradient(ox, oy, 20, ox, oy, or);
        rg.addColorStop(0, col);
        rg.addColorStop(1, 'rgba(255, 243, 248, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, CARD_W, CARD_H);
      }

      ctx.fillStyle = '#3F292B';
      ctx.textAlign = 'center';
      ctx.font = '700 60px "Poppins", sans-serif';
      const lines = wrapLines(ctx, text, CARD_W - 220);
      const lh = 82;
      const sy = (CARD_H - lines.length * lh) / 2 + 20;
      lines.forEach((l, i) => ctx.fillText(l, CARD_W / 2, sy + i * lh));

      if (author) {
        ctx.font = '500 26px "DM Mono", monospace';
        ctx.fillStyle = 'rgba(63, 41, 43, 0.72)';
        ctx.fillText(`— ${author}`, CARD_W / 2, sy + lines.length * lh + 48);
      }
      drawWatermark(ctx, 'rgba(63, 41, 43, 0.68)');
      break;
    }

    case 'polaroid-aura': {
      ctx.fillStyle = '#EDE4D8';
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Polaroid frame shadow + white border
      ctx.fillStyle = 'rgba(63, 41, 43, 0.16)';
      drawRoundedRect(ctx, 118, 128, CARD_W - 220, CARD_H - 240, 18);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 100, 110, CARD_W - 200, CARD_H - 220, 18);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#3F292B';
      ctx.stroke();

      // Inner photo window with abstract aura blur
      const px = 148;
      const py = 158;
      const pw = CARD_W - 296;
      const ph = 720;
      ctx.save();
      drawRoundedRect(ctx, px, py, pw, ph, 10);
      ctx.clip();

      const bg = ctx.createLinearGradient(px, py, px + pw, py + ph);
      bg.addColorStop(0, '#9ABCD7');
      bg.addColorStop(0.5, '#CDBDFF');
      bg.addColorStop(1, '#F4A2D0');
      ctx.fillStyle = bg;
      ctx.fillRect(px, py, pw, ph);

      const blur1 = ctx.createRadialGradient(px + pw * 0.3, py + ph * 0.35, 10, px + pw * 0.3, py + ph * 0.35, 340);
      blur1.addColorStop(0, 'rgba(254, 255, 175, 0.85)');
      blur1.addColorStop(1, 'rgba(254, 255, 175, 0)');
      ctx.fillStyle = blur1;
      ctx.fillRect(px, py, pw, ph);

      const blur2 = ctx.createRadialGradient(px + pw * 0.72, py + ph * 0.72, 10, px + pw * 0.72, py + ph * 0.72, 320);
      blur2.addColorStop(0, 'rgba(103, 6, 38, 0.35)');
      blur2.addColorStop(1, 'rgba(103, 6, 38, 0)');
      ctx.fillStyle = blur2;
      ctx.fillRect(px, py, pw, ph);
      ctx.restore();

      ctx.lineWidth = 3;
      ctx.strokeStyle = '#3F292B';
      drawRoundedRect(ctx, px, py, pw, ph, 10);
      ctx.stroke();

      // Caption in bottom Polaroid lip
      ctx.fillStyle = '#3F292B';
      ctx.textAlign = 'center';
      ctx.font = '700 44px "Patrick Hand", cursive';
      const lines = wrapLines(ctx, text, pw - 20).slice(0, 4);
      const sy = 955;
      lines.forEach((l, i) => ctx.fillText(l, CARD_W / 2, sy + i * 54));

      drawWatermark(ctx, 'rgba(63, 41, 43, 0.68)');
      break;
    }

    case 'newspaper-ransom': {
      ctx.fillStyle = '#EFEADF';
      ctx.fillRect(0, 0, CARD_W, CARD_H);
      drawPaperSpeckles(ctx, CARD_W, CARD_H, 23, 'rgba(63,41,43,0.06)', 'rgba(255,255,255,0.2)', 1500);

      // Newsprint column rules + masthead
      ctx.strokeStyle = 'rgba(63, 41, 43, 0.25)';
      ctx.lineWidth = 3;
      ctx.strokeRect(64, 64, CARD_W - 128, CARD_H - 128);
      ctx.fillStyle = '#3F292B';
      ctx.font = '700 26px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('THE DAILY UNPROCRASTINATE · EDITION 01', CARD_W / 2, 130);
      ctx.beginPath();
      ctx.moveTo(90, 156);
      ctx.lineTo(CARD_W - 90, 156);
      ctx.stroke();

      // Ransom cutout word blocks
      const words = text.trim().split(/\s+/);
      const styles = [
        { bg: '#3F292B', fg: '#FFFDD0', font: '700 54px "Archivo Black", sans-serif' },
        { bg: '#FFFFFF', fg: '#3F292B', font: '700 54px "Playfair Display", serif' },
        { bg: '#FEFFAF', fg: '#3F292B', font: '700 50px "Space Mono", monospace' },
        { bg: '#670626', fg: '#FFFDD0', font: '700 56px "Bricolage Grotesque", sans-serif' },
        { bg: '#FFBDC5', fg: '#3F292B', font: '700 52px "Syne", sans-serif' },
      ];

      // Measure & lay out cutout boxes centered in rows
      const maxRowW = CARD_W - 220;
      type BoxWord = { word: string; style: (typeof styles)[number]; w: number; h: number; tilt: number };
      const rows: BoxWord[][] = [[]];
      let rowW = 0;

      words.forEach((word, idx) => {
        const st = styles[idx % styles.length];
        ctx.font = st.font;
        const w = ctx.measureText(word).width + 44;
        const h = 88;
        const tilt = ((idx % 5) - 2) * 0.035;
        if (rowW + w > maxRowW && rows[rows.length - 1].length > 0) {
          rows.push([]);
          rowW = 0;
        }
        rows[rows.length - 1].push({ word, style: st, w, h, tilt });
        rowW += w + 18;
      });

      const totalH = rows.length * 108;
      let curY = (CARD_H - totalH) / 2 + 40;
      for (const row of rows) {
        const totalRowW = row.reduce((s, item) => s + item.w, 0) + (row.length - 1) * 18;
        let curX = (CARD_W - totalRowW) / 2;
        for (const item of row) {
          ctx.save();
          ctx.translate(curX + item.w / 2, curY);
          ctx.rotate(item.tilt);
          ctx.fillStyle = item.style.bg;
          ctx.fillRect(-item.w / 2, -item.h / 2, item.w, item.h);
          ctx.strokeStyle = '#3F292B';
          ctx.lineWidth = 3;
          ctx.strokeRect(-item.w / 2, -item.h / 2, item.w, item.h);
          ctx.fillStyle = item.style.fg;
          ctx.font = item.style.font;
          ctx.textAlign = 'center';
          ctx.fillText(item.word, 0, 18);
          ctx.restore();
          curX += item.w + 18;
        }
        curY += 108;
      }

      drawWatermark(ctx, 'rgba(63, 41, 43, 0.72)');
      break;
    }

    case 'noir-highlight': {
      ctx.fillStyle = '#121215';
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      const kw = pickKeyword(text, highlightWord);
      ctx.font = '700 62px "Syne", sans-serif';
      const lines = wrapLines(ctx, text, CARD_W - 220);
      const lh = 94;
      const sy = (CARD_H - lines.length * lh) / 2 + 20;

      lines.forEach((line, li) => {
        const tokens = line.split(' ');
        const totalW = ctx.measureText(line).width;
        let cx = (CARD_W - totalW) / 2;
        const y = sy + li * lh;

        tokens.forEach((tok, ti) => {
          const clean = tok.replace(/[^\w'-]/g, '').toLowerCase();
          const tw = ctx.measureText(tok).width;
          const isMatch = kw && clean === kw;
          if (isMatch) {
            ctx.fillStyle = '#FEFFAF';
            drawRoundedRect(ctx, cx - 12, y - 58, tw + 24, 78, 14);
            ctx.fill();
            ctx.fillStyle = '#121215';
          } else {
            ctx.fillStyle = '#FFFDD0';
          }
          ctx.textAlign = 'left';
          ctx.fillText(tok, cx, y);
          cx += tw + (ti < tokens.length - 1 ? ctx.measureText(' ').width : 0);
        });
      });

      if (author) {
        ctx.fillStyle = 'rgba(255, 253, 208, 0.7)';
        ctx.textAlign = 'center';
        ctx.font = '500 26px "DM Mono", monospace';
        ctx.fillText(`— ${author}`, CARD_W / 2, sy + lines.length * lh + 56);
      }
      drawWatermark(ctx, 'rgba(255, 253, 208, 0.65)');
      break;
    }

    case 'cork-sticky': {
      // Cork background
      ctx.fillStyle = '#C48D5C';
      ctx.fillRect(0, 0, CARD_W, CARD_H);
      drawPaperSpeckles(ctx, CARD_W, CARD_H, 41, 'rgba(92,55,28,0.16)', 'rgba(255,228,196,0.14)', 2200);

      // Tilted sticky note
      ctx.save();
      ctx.translate(CARD_W / 2, CARD_H / 2);
      ctx.rotate(-0.025);

      ctx.fillStyle = 'rgba(63, 41, 43, 0.25)';
      drawRoundedRect(ctx, -370 + 16, -390 + 18, 740, 780, 18);
      ctx.fill();

      ctx.fillStyle = '#FEFFAF';
      drawRoundedRect(ctx, -370, -390, 740, 780, 18);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#3F292B';
      ctx.stroke();

      // Pushpin at top
      ctx.fillStyle = '#670626';
      ctx.beginPath();
      ctx.arc(0, -340, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#3F292B';
      ctx.stroke();

      ctx.fillStyle = '#3F292B';
      ctx.textAlign = 'center';
      ctx.font = '700 58px "Indie Flower", cursive';
      const lines = wrapLines(ctx, text, 600);
      const lh = 76;
      const sy = -(lines.length * lh) / 2 + 34;
      lines.forEach((l, i) => ctx.fillText(l, 0, sy + i * lh));

      ctx.restore();
      drawWatermark(ctx, 'rgba(63, 41, 43, 0.85)');
      break;
    }

    case 'sunset-stripes': {
      ctx.fillStyle = '#FFF2D6';
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      const stripeColors = ['#670626', '#A62C2B', '#D95D39', '#F18F01', '#F4C95D'];
      const bandTop = 160;
      const bandH = 120;
      stripeColors.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, bandTop + i * bandH, CARD_W, bandH);
      });

      // Cream badge holding quote text
      drawRoundedRect(ctx, 90, 480, CARD_W - 180, 560, 40);
      ctx.fillStyle = '#FFF9E8';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#3F292B';
      ctx.stroke();

      ctx.fillStyle = '#3F292B';
      ctx.textAlign = 'center';
      ctx.font = '700 56px "Fraunces", Georgia, serif';
      const lines = wrapLines(ctx, text, CARD_W - 280);
      const lh = 74;
      const sy = 480 + (560 - lines.length * lh) / 2 + 40;
      lines.forEach((l, i) => ctx.fillText(l, CARD_W / 2, sy + i * lh));

      drawWatermark(ctx, 'rgba(63, 41, 43, 0.72)');
      break;
    }

    case 'notebook-liner': {
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Horizontal ruled lines
      ctx.strokeStyle = 'rgba(120, 162, 210, 0.42)';
      ctx.lineWidth = 2;
      for (let y = 180; y < CARD_H - 120; y += 72) {
        ctx.beginPath();
        ctx.moveTo(60, y);
        ctx.lineTo(CARD_W - 60, y);
        ctx.stroke();
      }
      // Pink margin rule
      ctx.strokeStyle = 'rgba(244, 162, 208, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(155, 60);
      ctx.lineTo(155, CARD_H - 60);
      ctx.stroke();

      // Spiral punch holes
      for (let y = 150; y < CARD_H - 120; y += 110) {
        ctx.fillStyle = '#E5E0D5';
        ctx.beginPath();
        ctx.arc(96, y, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#3F292B';
      ctx.textAlign = 'left';
      ctx.font = '700 58px "Kalam", cursive';
      const lines = wrapLines(ctx, text, CARD_W - 310);
      const lh = 84;
      const sy = (CARD_H - lines.length * lh) / 2 + 24;
      lines.forEach((l, i) => {
        const y = sy + i * lh;
        if (i === lines.length - 1) {
          // Highlighter marker underline on last line
          const w = ctx.measureText(l).width;
          ctx.fillStyle = 'rgba(254, 255, 175, 0.85)';
          ctx.fillRect(200, y - 16, Math.min(w + 14, CARD_W - 280), 28);
          ctx.fillStyle = '#3F292B';
        }
        ctx.fillText(l, 206, y);
      });

      drawWatermark(ctx, 'rgba(63, 41, 43, 0.68)');
      break;
    }
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not create PNG'))),
      'image/png'
    );
  });
}

export async function downloadQuoteCardPng(params: {
  text: string;
  templateId: QuoteCardTemplateId;
  smallLead?: string;
  highlightWord?: string;
  author?: string | null;
  fileName?: string;
}): Promise<void> {
  const blob = await renderQuoteCardBlob(params);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = params.fileName || `unprocrastinate-quote-${params.templateId}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function shareQuoteCardPng(params: {
  text: string;
  templateId: QuoteCardTemplateId;
  smallLead?: string;
  highlightWord?: string;
  author?: string | null;
  fileName?: string;
}): Promise<'shared' | 'downloaded'> {
  const blob = await renderQuoteCardBlob(params);
  const fileName = params.fileName || `unprocrastinate-quote-${params.templateId}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        files: [file],
        title: 'quote card · unprocrastinate',
        text: `“${params.text}” — unprocrastinate`,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'shared';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
