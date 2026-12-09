import type {
  AffirmationPackId,
  ManifestGoal,
  ManifestGoalCategory,
  TaskFont,
  VisionBoardItem,
} from '../../types';
import { detectImageSignature } from '../../lib/fileSecurity';

export interface BuiltInAffirmationPack {
  id: Exclude<AffirmationPackId, 'custom'>;
  emoji: string;
  label: string;
  tagline: string;
  bgHex: string;
  items: string[];
}

export const AFFIRMATION_PACKS: BuiltInAffirmationPack[] = [
  {
    id: 'exams',
    emoji: '📝',
    label: 'exams & grades',
    tagline: 'calm focus before tests & submissions',
    bgHex: '#FFBDC5',
    items: [
      'My preparation compounds every single focused hour I put in.',
      'I stay calm under exam pressure and recall what I practiced with clarity.',
      'One tough topic at a time is more than enough to master this syllabus.',
      'I trust the work I put in today instead of panicking about tomorrow.',
      'Progress over perfection — every problem I solve makes me sharper.',
    ],
  },
  {
    id: 'confidence',
    emoji: '⚡',
    label: 'confidence',
    tagline: 'main-character energy & self-belief',
    bgHex: '#CDBDFF',
    items: [
      'I belong in every room, lab, and opportunity I walk into.',
      'I keep promises to myself even when motivation is low.',
      'Starting imperfectly still puts me miles ahead of waiting for the right mood.',
      'My voice, ideas, and curiosity matter.',
      'I do hard things without needing everything to feel easy first.',
    ],
  },
  {
    id: 'career',
    emoji: '💼',
    label: 'career & internships',
    tagline: 'building skills, shipping projects & interviews',
    bgHex: '#FEFFAF',
    items: [
      'Every project I ship and every rejection I learn from builds my edge.',
      'I am becoming someone companies and teams are excited to bet on.',
      'Consistency in small daily reps beats bursts of last-minute panic.',
      'My work speaks louder than imposter syndrome.',
      'I ask bold questions, apply anyway, and trust my trajectory.',
    ],
  },
];

export const SCRIPTING_PROMPTS: { id: string; emoji: string; prompt: string }[] = [
  {
    id: 'moment',
    emoji: '🎉',
    prompt:
      'Describe the exact moment you found out you achieved this goal. Where were you, and who did you text first?',
  },
  {
    id: 'tuesday',
    emoji: '☀️',
    prompt:
      "It's 6 months from now and your dream routine is just your normal Tuesday. What does your morning look like?",
  },
  {
    id: 'obstacle',
    emoji: '🧗',
    prompt:
      'What moment almost made you quit along the way, and what are you proudest of for pushing through?',
  },
  {
    id: 'thank_you',
    emoji: '💌',
    prompt:
      'Write a thank-you note from your future self for the small unglamorous habits you started this week.',
  },
];

export const GOAL_CATEGORIES: {
  id: ManifestGoalCategory;
  emoji: string;
  label: string;
  accentHex: string;
}[] = [
  { id: 'academic', emoji: '📚', label: 'academic', accentHex: '#670626' },
  { id: 'career', emoji: '💼', label: 'career', accentHex: '#004F49' },
  { id: 'health', emoji: '💪', label: 'health', accentHex: '#66023C' },
  { id: 'personal', emoji: '✨', label: 'personal', accentHex: '#355E3B' },
];

export const VISION_STICKER_STYLES: {
  label: string;
  bgHex: string;
  textColor: string;
}[] = [
  { label: 'butter mindaro', bgHex: '#FEFFAF', textColor: '#3F292B' },
  { label: 'brand lavender', bgHex: '#CDBDFF', textColor: '#3F292B' },
  { label: 'soft pink', bgHex: '#FFBDC5', textColor: '#3F292B' },
  { label: 'powder blue', bgHex: '#9ABCD7', textColor: '#3F292B' },
  { label: 'claret bold', bgHex: '#670626', textColor: '#FFFDD0' },
  { label: 'pine teal', bgHex: '#004F49', textColor: '#FFFDD0' },
  { label: 'blush pop', bgHex: '#F4A2D0', textColor: '#3F292B' },
  { label: 'cream paper', bgHex: '#FFFDD0', textColor: '#3F292B' },
];

export async function compressVisionImageFile(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please choose a valid JPEG, PNG, or WebP image.');
  }
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!detectImageSignature(head)) {
    throw new Error('Selected file failed image signature verification (JPG, PNG, or WebP only).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image.'));
    el.src = dataUrl;
  });

  const maxSide = 680;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');

  ctx.fillStyle = '#FFFDD0';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let encoded = canvas.toDataURL('image/jpeg', 0.8);
  if (encoded.length > 360_000) {
    encoded = canvas.toDataURL('image/jpeg', 0.62);
  }
  if (encoded.length > 430_000) {
    throw new Error('Image is still too large after compression. Try a smaller image.');
  }
  return encoded;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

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

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function fontCssForCanvas(font: TaskFont, sizePx: number, weight = 700): string {
  return `${weight} ${sizePx}px "${font}", "Plus Jakarta Sans", sans-serif`;
}

export async function downloadVisionBoardWallpaper(params: {
  items: VisionBoardItem[];
  goals: ManifestGoal[];
  userName: string;
  ratio: 'desktop' | 'phone';
  bgThemeHex: string;
}): Promise<void> {
  const { items, goals, userName, ratio, bgThemeHex } = params;
  const { waitForFontsReady } = await import('../../lib/fontLoader');
  await waitForFontsReady(items.map((i) => i.font));
  const width = ratio === 'desktop' ? 1920 : 1080;
  const height = ratio === 'desktop' ? 1080 : 1920;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas for wallpaper.');

  // Background + subtle dot grid
  ctx.fillStyle = bgThemeHex || '#FFFDD0';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(63, 41, 43, 0.08)';
  for (let gx = 32; gx < width; gx += 44) {
    for (let gy = 32; gy < height; gy += 44) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Header badge
  const padX = ratio === 'desktop' ? 76 : 56;
  const headerY = ratio === 'desktop' ? 68 : 88;
  ctx.fillStyle = '#3F292B';
  ctx.font = '800 42px Unbounded, sans-serif';
  ctx.fillText(`✨ ${userName.toLowerCase()}'s vision board`, padX, headerY);

  ctx.fillStyle = 'rgba(63, 41, 43, 0.72)';
  ctx.font = '500 22px "DM Mono", monospace';
  ctx.fillText('manifested on Unprocrastinate', padX, headerY + 38);

  const cols = ratio === 'desktop' ? 4 : 2;
  const visibleItems = items.slice(0, ratio === 'desktop' ? 8 : 6);
  const gap = ratio === 'desktop' ? 36 : 30;
  const topOffset = headerY + 84;
  const footerReserve = 94;
  const gridWidth = width - padX * 2;
  const cellW = Math.floor((gridWidth - gap * (cols - 1)) / cols);
  const rows = Math.max(1, Math.ceil(visibleItems.length / cols));
  const availH = height - topOffset - footerReserve;
  const cellH = Math.min(
    ratio === 'desktop' ? 370 : 420,
    Math.floor((availH - gap * (rows - 1)) / rows)
  );

  // Preload images
  const loadedImages = await Promise.all(
    visibleItems.map((item) =>
      item.kind === 'image' && item.imageDataUrl
        ? loadCanvasImage(item.imageDataUrl)
        : Promise.resolve(null)
    )
  );

  for (let i = 0; i < visibleItems.length; i++) {
    const item = visibleItems[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = padX + col * (cellW + gap) + cellW / 2;
    const cy = topOffset + row * (cellH + gap) + cellH / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((item.tiltDeg || 0) * Math.PI) / 180);

    const x = -cellW / 2;
    const y = -cellH / 2;

    // Hard offset shadow
    drawRoundedRect(ctx, x + 8, y + 8, cellW, cellH, 24);
    ctx.fillStyle = '#3F292B';
    ctx.fill();

    // Sticker card face
    drawRoundedRect(ctx, x, y, cellW, cellH, 24);
    ctx.fillStyle = item.bgHex || '#FEFFAF';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3F292B';
    ctx.stroke();

    // Tape accent at top center
    drawRoundedRect(ctx, -44, y - 12, 88, 22, 6);
    ctx.fillStyle = '#FFBDC5';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3F292B';
    ctx.stroke();

    const img = loadedImages[i];
    if (item.kind === 'image' && img) {
      const imgPad = 20;
      const imgW = cellW - imgPad * 2;
      const imgH = item.caption ? cellH - 94 : cellH - imgPad * 2;
      ctx.save();
      drawRoundedRect(ctx, x + imgPad, y + imgPad + 6, imgW, imgH, 16);
      ctx.clip();

      // Cover crop
      const scale = Math.max(imgW / img.width, imgH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(
        img,
        x + imgPad + (imgW - dw) / 2,
        y + imgPad + 6 + (imgH - dh) / 2,
        dw,
        dh
      );
      ctx.restore();

      ctx.lineWidth = 3;
      ctx.strokeStyle = '#3F292B';
      drawRoundedRect(ctx, x + imgPad, y + imgPad + 6, imgW, imgH, 16);
      ctx.stroke();

      if (item.caption) {
        ctx.fillStyle = item.textColor || '#3F292B';
        ctx.font = fontCssForCanvas(item.font, 22, 700);
        const lines = wrapCanvasText(ctx, item.caption, cellW - 44).slice(0, 2);
        lines.forEach((line, lIdx) => {
          ctx.fillText(line, x + 22, y + cellH - 44 + lIdx * 24);
        });
      }
    } else if (item.kind === 'goal') {
      const linkedGoal = goals.find((g) => g.id === item.goalId);
      const emoji = linkedGoal?.emoji || '🎯';
      const title = linkedGoal?.title || item.title || 'my goal';
      ctx.fillStyle = item.textColor || '#3F292B';
      ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(emoji, x + 26, y + 66);

      ctx.font = fontCssForCanvas(item.font, 26, 800);
      const lines = wrapCanvasText(ctx, title, cellW - 52).slice(0, 4);
      lines.forEach((line, idx) => {
        ctx.fillText(line, x + 26, y + 114 + idx * 34);
      });

      if (item.caption) {
        ctx.font = '500 18px "DM Mono", monospace';
        const capLines = wrapCanvasText(ctx, item.caption, cellW - 52).slice(0, 2);
        capLines.forEach((line, idx) => {
          ctx.fillText(line, x + 26, y + cellH - 48 + idx * 22);
        });
      }
    } else {
      // Quote / text sticker
      ctx.fillStyle = item.textColor || '#3F292B';
      ctx.font = fontCssForCanvas(item.font, 28, 800);
      const lines = wrapCanvasText(ctx, item.title || item.caption, cellW - 52).slice(0, 5);
      const startY = y + Math.max(76, (cellH - lines.length * 36) / 2 + 18);
      lines.forEach((line, idx) => {
        ctx.fillText(line, x + 26, startY + idx * 36);
      });
      if (item.title && item.caption) {
        ctx.font = '500 18px "DM Mono", monospace';
        ctx.fillText(`— ${item.caption.slice(0, 34)}`, x + 26, y + cellH - 28);
      }
    }

    ctx.restore();
  }

  // Bottom app watermark badge
  drawRoundedRect(ctx, width - 310, height - 74, 250, 44, 22);
  ctx.fillStyle = '#CDBDFF';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3F292B';
  ctx.stroke();

  ctx.fillStyle = '#3F292B';
  ctx.font = '500 19px "DM Mono", monospace';
  ctx.fillText('U  Unprocrastinate', width - 290, height - 45);

  const link = document.createElement('a');
  link.download = `Unprocrastinate-vision-board-${ratio}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
