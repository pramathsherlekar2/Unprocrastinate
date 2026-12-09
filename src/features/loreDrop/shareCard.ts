import { waitForFontsReady } from '../../lib/fontLoader';
import type { PetAccessoryId, PetEvolutionStage, PetSpeciesId } from '../../types';
import { getPetSpeciesMeta } from '../pets/petCatalog';
import type { LoreFrameDef } from '../rewards/levelSystem';
import type { LoreRestStats, LoreStats } from './loreUtils';
import { formatHours, formatHoursShort } from './loreUtils';

export interface LoreSharePetInfo {
  name: string;
  species: PetSpeciesId;
  accessory?: PetAccessoryId;
  evolution?: PetEvolutionStage;
}

export type LoreShareSlideId =
  | 'intro'
  | 'tasks'
  | 'personality'
  | 'focus'
  | 'habit'
  | 'snooze'
  | 'rest'
  | 'summary';

export const LORE_SLIDE_LABELS: Record<LoreShareSlideId, string> = {
  intro: 'intro',
  tasks: 'tasks',
  personality: 'personality',
  focus: 'focus',
  habit: 'top habit',
  snooze: 'snooze',
  rest: 'rest & care',
  summary: 'summary',
};

const W = 1080;
const H = 1920;
const INK = '#3F292B';
const CREAM = '#FFFDD0';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function stickerBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  r = 36,
  shadow = 14
) {
  ctx.fillStyle = INK;
  roundRect(ctx, x + shadow, y + shadow, w, h, r);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  stroke: string,
  fg: string,
  fill?: string
) {
  ctx.save();
  ctx.font = "600 32px 'DM Mono', ui-monospace, monospace";
  const textW = ctx.measureText(text).width;
  const padX = 34;
  const h = 68;
  const w = textW + padX * 2;
  if (fill) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fill();
  }
  ctx.lineWidth = 4;
  ctx.strokeStyle = stroke;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + h / 2 + 2);
  ctx.restore();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  weight = 800,
  family = "'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif"
) {
  let size = startSize;
  do {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 4;
  } while (size > 24);
  return size;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 4): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  return lines;
}

function drawFloorGrid(ctx: CanvasRenderingContext2D, bg: string, gridColor: string) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 3;
  // Subtle perspective grid near bottom third like .ld-floor
  const horizonY = Math.round(H * 0.62);
  const cols = 12;
  for (let i = 0; i <= cols; i++) {
    const topX = W * 0.1 + (W * 0.8 * i) / cols;
    const botX = -W * 0.3 + (W * 1.6 * i) / cols;
    ctx.beginPath();
    ctx.moveTo(topX, horizonY);
    ctx.lineTo(botX, H);
    ctx.stroke();
  }
  const rows = 8;
  for (let r = 0; r <= rows; r++) {
    const t = Math.pow(r / rows, 1.45);
    const y = horizonY + (H - horizonY) * t;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSlideChrome(ctx: CanvasRenderingContext2D, stats: LoreStats, fg: string) {
  ctx.save();
  ctx.fillStyle = fg;
  ctx.font = "700 34px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`📜 lore drop · ${stats.monthLabel}`, 86, 138);

  // Small watermark at bottom
  ctx.globalAlpha = 0.85;
  ctx.font = "600 30px 'DM Mono', ui-monospace, monospace";
  ctx.textAlign = 'center';
  ctx.fillText('unprocrastinate', W / 2, H - 86);
  ctx.restore();
}

function drawPetCanvasSticker(
  ctx: CanvasRenderingContext2D,
  pet: LoreSharePetInfo,
  cx: number,
  cy: number,
  radius = 86
) {
  const meta = getPetSpeciesMeta(pet.species);
  ctx.save();
  // Sticker badge backing
  stickerBox(ctx, cx - radius, cy - radius, radius * 2, radius * 2, meta.cardBgHex, 34, 10);

  // Cute stylized full-body mascot silhouette using species palette
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = INK;

  // Ears
  ctx.fillStyle = meta.primaryHex;
  ctx.beginPath();
  ctx.arc(cx - radius * 0.34, cy - radius * 0.42, radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + radius * 0.34, cy - radius * 0.42, radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Body
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.28, radius * 0.34, radius * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.beginPath();
  ctx.ellipse(cx, cy - radius * 0.12, radius * 0.44, radius * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blush cheeks
  ctx.fillStyle = '#F4A2D0';
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.25, cy - radius * 0.03, radius * 0.09, radius * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + radius * 0.25, cy - radius * 0.03, radius * 0.09, radius * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes & smile
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx - radius * 0.17, cy - radius * 0.14, 5.5, 0, Math.PI * 2);
  ctx.arc(cx + radius * 0.17, cy - radius * 0.14, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy - radius * 0.04, 10, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = 4;
  ctx.stroke();

  // Pet name tag underneath
  ctx.fillStyle = INK;
  ctx.font = "700 22px 'DM Mono', ui-monospace, monospace";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(`🐾 ${pet.name.slice(0, 12)}`, cx, cy + radius + 16);
  ctx.restore();
}

function drawIntroSlide(
  ctx: CanvasRenderingContext2D,
  stats: LoreStats,
  displayName: string,
  pet?: LoreSharePetInfo | null
) {
  drawFloorGrid(ctx, '#66023C', 'rgba(255,189,197,0.3)');
  drawSlideChrome(ctx, stats, CREAM);

  // Cube sticker showcase
  const cx = W / 2;
  const cy = 580;
  stickerBox(ctx, cx - 220, cy - 220, 440, 440, '#CDBDFF', 52, 20);
  // Tilted mini accent stickers around main cube
  ctx.save();
  ctx.translate(cx - 260, cy - 170);
  ctx.rotate(-0.18);
  stickerBox(ctx, -82, -82, 164, 164, '#CAD183', 32, 10);
  ctx.font = '72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✅', 0, 6);
  ctx.restore();

  ctx.save();
  ctx.translate(cx + 260, cy + 160);
  ctx.rotate(0.16);
  stickerBox(ctx, -82, -82, 164, 164, '#9ABCD7', 32, 10);
  ctx.font = '72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⏱️', 0, 6);
  ctx.restore();

  // Center face content
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '150px system-ui, sans-serif';
  ctx.fillText('📜', cx, cy - 46);
  ctx.fillStyle = INK;
  ctx.font = "800 54px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText('lore drop', cx, cy + 108);
  ctx.restore();

  // Headline
  const headline = stats.isCurrentMonth ? 'your lore so far 👀' : 'your lore just dropped 👀';
  ctx.save();
  ctx.fillStyle = CREAM;
  fitText(ctx, headline, W - 172, 92, 800);
  const hLines = wrapLines(ctx, headline, W - 172, 3);
  let y = 1040;
  for (const line of hLines) {
    // Hard shadow extrude
    ctx.fillStyle = INK;
    ctx.fillText(line, 94, y + 8);
    ctx.fillStyle = CREAM;
    ctx.fillText(line, 86, y);
    y += 108;
  }

  // Hand-written subtitle
  const sub = `${displayName}, let’s see how much you didn’t procrastinate in ${stats.monthName} ✨`;
  ctx.font = "600 58px 'Caveat', cursive";
  const sLines = wrapLines(ctx, sub, W - 172, 3);
  y += 28;
  for (const line of sLines) {
    ctx.fillText(line, 86, y);
    y += 72;
  }
  ctx.restore();

  if (pet) {
    drawPetCanvasSticker(ctx, pet, W - 210, 1570, 92);
  }
}

function drawTasksSlide(ctx: CanvasRenderingContext2D, stats: LoreStats) {
  drawFloorGrid(ctx, '#CAD183', 'rgba(63,41,43,0.2)');
  drawSlideChrome(ctx, stats, INK);

  // Floating sticker badges
  ctx.save();
  ctx.translate(870, 410);
  ctx.rotate(0.18);
  stickerBox(ctx, -84, -84, 168, 168, CREAM, 36, 12);
  ctx.font = '84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('📚', 0, 6);
  ctx.restore();

  ctx.save();
  ctx.translate(840, 1410);
  ctx.rotate(-0.2);
  stickerBox(ctx, -78, -78, 156, 156, '#CDBDFF', 34, 12);
  ctx.font = '76px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🎯', 0, 6);
  ctx.restore();

  drawPill(ctx, 86, 460, '✅ tasks crushed', INK, INK);

  // Huge extruded count
  const countText = stats.tasksDone.toLocaleString();
  ctx.save();
  fitText(ctx, countText, W - 180, 290, 800);
  ctx.fillStyle = INK;
  ctx.fillText(countText, 100, 894);
  ctx.lineWidth = 10;
  ctx.strokeStyle = INK;
  ctx.strokeText(countText, 86, 880);
  ctx.fillStyle = CREAM;
  ctx.fillText(countText, 86, 880);

  // Label
  ctx.fillStyle = INK;
  ctx.font = "800 58px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  const labelLines = wrapLines(ctx, `tasks done in ${stats.monthName}`, W - 180, 2);
  let y = 1020;
  for (const line of labelLines) {
    ctx.fillText(line, 86, y);
    y += 74;
  }

  // Delta badge
  const change =
    stats.prevTasksDone > 0
      ? (() => {
          const pct = Math.round(((stats.tasksDone - stats.prevTasksDone) / stats.prevTasksDone) * 100);
          if (pct === 0) return 'same as last month. consistent queen/king 👑';
          return pct > 0 ? `+${pct}% vs last month 📈` : `${pct}% vs last month. it happens 🫶`;
        })()
      : 'your first month of lore 🎉';

  ctx.font = "700 34px 'Plus Jakarta Sans', system-ui, sans-serif";
  const badgeW = Math.min(W - 172, ctx.measureText(change).width + 72);
  stickerBox(ctx, 86, y + 30, badgeW, 88, '#004F49', 26, 10);
  ctx.fillStyle = CREAM;
  ctx.textBaseline = 'middle';
  ctx.fillText(change, 122, y + 76, W - 244);
  ctx.restore();
}

function drawPersonalitySlide(ctx: CanvasRenderingContext2D, stats: LoreStats) {
  drawFloorGrid(ctx, '#670626', 'rgba(254,255,175,0.24)');
  drawSlideChrome(ctx, stats, CREAM);

  drawPill(ctx, 86, 300, '🧩 your quadrant personality', CREAM, CREAM);

  const p = stats.personality;
  const cx = W / 2;
  const cy = 780;
  const r = 270;

  // Coin circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx + 12, cy + 12, r, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#FEFFAF';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 24, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '150px system-ui, sans-serif';
  ctx.fillText(p?.emoji ?? '✨', cx, cy - 64);

  const pTitle = p?.title ?? 'getting started';
  ctx.fillStyle = INK;
  fitText(ctx, pTitle, r * 1.55, 48, 800);
  ctx.fillText(pTitle, cx, cy + 78);

  if (p) {
    ctx.font = "700 32px 'DM Mono', ui-monospace, monospace";
    ctx.fillText(`${p.share}% of finished tasks`, cx, cy + 144);
  }
  ctx.restore();

  // Personality tagline
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = CREAM;
  const lineText = p?.line ?? 'every completed task shapes your lore';
  ctx.font = "800 50px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  const lines = wrapLines(ctx, lineText, W - 160, 3);
  let y = 1210;
  for (const line of lines) {
    ctx.fillText(line, cx, y);
    y += 66;
  }

  // 4 Quadrant pills
  const quads: Array<[string, number]> = [
    ['🚨', stats.quadrantCounts.q1],
    ['🎯', stats.quadrantCounts.q2],
    ['⚡', stats.quadrantCounts.q3],
    ['🧊', stats.quadrantCounts.q4],
  ];
  const cellW = 190;
  const gap = 24;
  const totalW = quads.length * cellW + (quads.length - 1) * gap;
  const startX = (W - totalW) / 2;
  const qY = 1480;
  quads.forEach(([emoji, n], idx) => {
    const qx = startX + idx * (cellW + gap);
    ctx.strokeStyle = 'rgba(255,253,208,0.65)';
    ctx.lineWidth = 4;
    roundRect(ctx, qx, qY, cellW, 92, 24);
    ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.font = "700 34px 'DM Mono', ui-monospace, monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${emoji} ${n}`, qx + cellW / 2, qY + 48);
  });
  ctx.restore();
}

function drawFocusSlide(ctx: CanvasRenderingContext2D, stats: LoreStats) {
  drawFloorGrid(ctx, '#004F49', 'rgba(202,209,131,0.3)');
  drawSlideChrome(ctx, stats, CREAM);

  drawPill(ctx, 86, 300, '⏱️ focus hours', CREAM, CREAM);

  // Orbital rings + focal readout
  const cx = W / 2;
  const cy = 720;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 260, 0, Math.PI * 2);
  ctx.lineWidth = 28;
  ctx.strokeStyle = '#CAD183';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 260, -Math.PI * 0.75, -Math.PI * 0.15);
  ctx.lineWidth = 28;
  ctx.strokeStyle = CREAM;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 260, -Math.PI * 0.15, Math.PI * 0.35);
  ctx.lineWidth = 28;
  ctx.strokeStyle = '#F4A2D0';
  ctx.stroke();

  ctx.setLineDash([22, 16]);
  ctx.beginPath();
  ctx.arc(cx, cy, 196, 0, Math.PI * 2);
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#9ABCD7';
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '104px system-ui, sans-serif';
  ctx.fillText('⏱️', cx, cy - 62);

  const focusShort = formatHoursShort(stats.focusSeconds);
  fitText(ctx, focusShort, 340, 120, 800);
  ctx.fillStyle = INK;
  ctx.fillText(focusShort, cx + 8, cy + 72);
  ctx.fillStyle = CREAM;
  ctx.fillText(focusShort, cx, cy + 64);
  ctx.restore();

  // Headline
  const line = `locked in across ${stats.focusSessions} focus session${stats.focusSessions === 1 ? '' : 's'} 🔒`;
  ctx.save();
  ctx.fillStyle = CREAM;
  ctx.font = "800 54px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  const lines = wrapLines(ctx, line, W - 172, 3);
  let y = 1130;
  for (const l of lines) {
    ctx.fillText(l, 86, y);
    y += 72;
  }

  // Two detail boxes
  const boxW = (W - 172 - 36) / 2;
  const boxY = 1400;
  stickerBox(ctx, 86, boxY, boxW, 210, CREAM, 30, 12);
  ctx.fillStyle = INK;
  ctx.font = "800 50px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(formatHours(stats.longestSessionSeconds), 124, boxY + 96, boxW - 76);
  ctx.font = "600 28px 'DM Mono', ui-monospace, monospace";
  ctx.fillText('longest session', 124, boxY + 158, boxW - 76);

  if (stats.peak) {
    const rightX = 86 + boxW + 36;
    stickerBox(ctx, rightX, boxY, boxW, 210, '#CDBDFF', 30, 12);
    ctx.fillStyle = INK;
    fitText(ctx, `${stats.peak.emoji} ${stats.peak.title}`, boxW - 68, 40, 800);
    ctx.fillText(`${stats.peak.emoji} ${stats.peak.title}`, rightX + 36, boxY + 96, boxW - 72);
    ctx.font = "600 28px 'DM Mono', ui-monospace, monospace";
    ctx.fillText(`peak: ${stats.peak.range}`, rightX + 36, boxY + 158, boxW - 72);
  }
  ctx.restore();
}

function drawHabitSlide(ctx: CanvasRenderingContext2D, stats: LoreStats) {
  drawFloorGrid(ctx, '#9ABCD7', 'rgba(63,41,43,0.2)');
  drawSlideChrome(ctx, stats, INK);

  drawPill(ctx, 86, 310, '🔁 top habit', INK, INK);

  const h = stats.topHabit;
  const cx = W / 2;
  stickerBox(ctx, cx - 190, 520, 380, 380, CREAM, 76, 18);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '190px system-ui, sans-serif';
  ctx.fillText(h?.emoji ?? '🔁', cx, 718);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = INK;
  const habitName = h?.name ?? 'daily habit momentum';
  fitText(ctx, habitName, W - 172, 74, 800);
  const nameLines = wrapLines(ctx, habitName, W - 172, 2);
  let y = 1070;
  for (const l of nameLines) {
    ctx.fillText(l, 86, y);
    y += 88;
  }

  ctx.font = "800 50px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  const daysText = h
    ? `showed up ${h.doneDays} day${h.doneDays === 1 ? '' : 's'} this month`
    : `${stats.habitCheckIns} habit check-ins this month`;
  const daysLines = wrapLines(ctx, daysText, W - 172, 2);
  y += 18;
  for (const l of daysLines) {
    ctx.fillText(l, 86, y);
    y += 66;
  }

  ctx.font = "600 58px 'Caveat', cursive";
  ctx.fillText(`${stats.habitCheckIns} habit check-ins total. that’s the lore 💪`, 86, y + 64, W - 172);
  ctx.restore();
}

function drawSnoozeSlide(ctx: CanvasRenderingContext2D, stats: LoreStats) {
  drawFloorGrid(ctx, '#FFBDC5', 'rgba(103,6,38,0.2)');
  drawSlideChrome(ctx, stats, INK);

  drawPill(ctx, 86, 330, '😴 snooze confession', INK, INK);

  const s = stats.mostSnoozed;
  const countStr = `${s?.count ?? stats.totalSnoozes}×`;
  ctx.save();
  fitText(ctx, countStr, W - 172, 280, 800);
  ctx.fillStyle = INK;
  ctx.fillText(countStr, 100, 774);
  ctx.fillStyle = '#670626';
  ctx.fillText(countStr, 86, 760);

  ctx.fillStyle = INK;
  ctx.font = "800 52px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  const confession = s
    ? `you snoozed “${s.title}” ${s.count === 1 ? 'once' : `${s.count} times`} 💀`
    : `${stats.totalSnoozes} snoozes logged this month 💀`;
  const lines = wrapLines(ctx, confession, W - 172, 4);
  let y = 930;
  for (const l of lines) {
    ctx.fillText(l, 86, y);
    y += 68;
  }

  ctx.font = "600 32px 'DM Mono', ui-monospace, monospace";
  ctx.fillText(`${stats.totalSnoozes} snoozes this month in total`, 86, y + 34);

  ctx.save();
  ctx.translate(86, y + 120);
  ctx.rotate(-0.04);
  stickerBox(ctx, 0, 0, 720, 120, CREAM, 30, 10);
  ctx.fillStyle = INK;
  ctx.font = "700 54px 'Caveat', cursive";
  ctx.textBaseline = 'middle';
  ctx.fillText('future-you is still waiting 😭', 40, 62);
  ctx.restore();

  // Floating snooze emojis
  ctx.font = '82px system-ui, sans-serif';
  ctx.fillText('💤', 160, 1590);
  ctx.fillText('😴', 480, 1650);
  ctx.fillText('⏰', 790, 1560);
  ctx.restore();
}

function drawRestSlide(
  ctx: CanvasRenderingContext2D,
  stats: LoreStats,
  rest: LoreRestStats,
  includeWellbeingInLore: boolean
) {
  drawFloorGrid(ctx, '#9ABCD7', 'rgba(63,41,43,0.16)');
  drawSlideChrome(ctx, stats, INK);

  drawPill(ctx, 86, 280, '🛌 rest & care', INK, INK);

  const lines: Array<{ e: string; t: string }> = [];
  if (rest.restDays) lines.push({ e: '🛌', t: `${rest.restDays} rest day${rest.restDays === 1 ? '' : 's'} after busy weeks` });
  if (rest.earlyNights) lines.push({ e: '🌙', t: `${rest.earlyNights} night${rest.earlyNights === 1 ? '' : 's'} you stopped before bedtime` });
  // Strictly gate private wellbeing metrics behind includeWellbeingInLore
  if (includeWellbeingInLore) {
    if (rest.windDowns) lines.push({ e: '🕯️', t: `${rest.windDowns} wind-down${rest.windDowns === 1 ? '' : 's'}` });
    if (rest.calmUses) lines.push({ e: '🌬️', t: `${rest.calmUses} calm-corner break${rest.calmUses === 1 ? '' : 's'}` });
    if (rest.goodThings) lines.push({ e: '🌼', t: `${rest.goodThings} small good thing${rest.goodThings === 1 ? '' : 's'} done` });
    if (rest.avgMood !== null) {
      lines.push({
        e: rest.avgMood >= 3.5 ? '🙂' : rest.avgMood >= 2.5 ? '😐' : '🌧️',
        t: `average mood ${rest.avgMood.toFixed(1)}/5 — every day counted`,
      });
    }
  }
  if (rest.bossesBeaten) {
    lines.push({ e: '👾', t: `${rest.bossesBeaten} exam boss${rest.bossesBeaten === 1 ? '' : 'es'} beaten on your Semester Map` });
  }

  ctx.save();
  ctx.fillStyle = INK;
  ctx.font = "800 54px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  const headline = rest.restDays
    ? `you took ${rest.restDays} rest day${rest.restDays === 1 ? '' : 's'}. recovery is part of the grind 🛌`
    : 'you looked after yourself too 💛';
  const headLines = wrapLines(ctx, headline, W - 172, 3);
  let y = 440;
  for (const l of headLines) {
    ctx.fillText(l, 86, y);
    y += 72;
  }

  let cardY = y + 36;
  for (const item of lines.slice(0, 6)) {
    stickerBox(ctx, 86, cardY, W - 172, 118, CREAM, 26, 10);
    ctx.font = '46px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.e, 124, cardY + 60);
    ctx.fillStyle = INK;
    ctx.font = "700 32px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(item.t, 198, cardY + 60, W - 320);
    cardY += 144;
  }
  ctx.restore();
}

function drawSummarySlide(
  ctx: CanvasRenderingContext2D,
  stats: LoreStats,
  displayName: string,
  pet?: LoreSharePetInfo | null
) {
  // Background + dotted pattern
  ctx.fillStyle = '#CDBDFF';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(63,41,43,0.16)';
  for (let y = 20; y < H; y += 44) {
    for (let x = 20; x < W; x += 44) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSlideChrome(ctx, stats, INK);

  const title = `${displayName}’s ${stats.monthName} lore 📜`;
  ctx.save();
  ctx.fillStyle = INK;
  fitText(ctx, title, W - 180, 74, 800);
  const titleLines = wrapLines(ctx, title, W - 180, 2);
  let ty = 280;
  for (const l of titleLines) {
    ctx.fillText(l, 90, ty);
    ty += 88;
  }
  ctx.restore();

  // Stat tiles
  const tiles: { value: string; label: string; fill: string }[] = [
    { value: String(stats.tasksDone), label: '✅ tasks done', fill: '#CAD183' },
    { value: formatHoursShort(stats.focusSeconds), label: '⏱️ locked in', fill: '#9ABCD7' },
    {
      value: stats.topHabit ? String(stats.topHabit.doneDays) : String(stats.habitCheckIns),
      label: stats.topHabit ? `${stats.topHabit.emoji} days of ${stats.topHabit.name}`.slice(0, 26) : '🔁 habit check-ins',
      fill: '#F4A2D0',
    },
    stats.assignments
      ? {
          value: `${stats.assignments.onTime}/${stats.assignments.total}`,
          label: '📚 on time',
          fill: '#FEFFAF',
        }
      : { value: String(stats.events.total), label: '📅 events', fill: '#FEFFAF' },
  ];
  const tileW = 420;
  const tileH = 300;
  tiles.forEach((t, i) => {
    const x = 90 + (i % 2) * (tileW + 60);
    const y = 470 + Math.floor(i / 2) * (tileH + 60);
    stickerBox(ctx, x, y, tileW, tileH, t.fill);
    ctx.fillStyle = INK;
    fitText(ctx, t.value, tileW - 80, 120);
    ctx.fillText(t.value, x + 40, y + 160);
    ctx.font = "500 34px 'DM Mono', ui-monospace, monospace";
    ctx.fillText(t.label, x + 40, y + 240, tileW - 80);
  });

  // Personality band
  const bandY = 1200;
  stickerBox(ctx, 90, bandY, W - 180, 280, '#670626');
  ctx.fillStyle = '#FFBDC5';
  ctx.font = "500 34px 'DM Mono', ui-monospace, monospace";
  ctx.fillText('personality', 140, bandY + 80);
  ctx.fillStyle = CREAM;
  const persona = stats.personality ? `${stats.personality.emoji} ${stats.personality.title}` : '✨ just getting started';
  fitText(ctx, persona, W - 280, 62);
  ctx.fillText(persona, 140, bandY + 170);
  if (stats.peak) {
    ctx.font = "600 40px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`${stats.peak.emoji} ${stats.peak.title}`, 140, bandY + 234);
  }

  // Footer
  ctx.fillStyle = INK;
  ctx.font = "800 52px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText('Unprocrastinate', 90, 1650);
  ctx.font = "500 34px 'DM Mono', ui-monospace, monospace";
  ctx.fillText('stop scrolling. start doing.', 90, 1715);

  if (pet) {
    drawPetCanvasSticker(ctx, pet, W - 210, 1650, 82);
  }
}

function drawEquippedLoreFrame(
  ctx: CanvasRenderingContext2D,
  frame: LoreFrameDef,
  activeBadge?: string | null
) {
  ctx.save();
  // Outer thick frame border
  ctx.lineWidth = 22;
  ctx.strokeStyle = frame.borderHex;
  roundRect(ctx, 22, 22, W - 44, H - 44, 48);
  ctx.stroke();

  // Inner dashed accent trim
  ctx.setLineDash([28, 18]);
  ctx.lineWidth = 6;
  ctx.strokeStyle = frame.accentHex;
  roundRect(ctx, 44, 44, W - 88, H - 88, 36);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top-right frame badge sticker
  const label = activeBadge ? `${frame.badgeEmoji} ${activeBadge}` : `${frame.badgeEmoji} ${frame.name}`;
  ctx.font = "700 28px 'DM Mono', ui-monospace, monospace";
  const pillW = Math.min(540, ctx.measureText(label).width + 52);
  const pillX = W - 64 - pillW;
  const pillY = 92;
  stickerBox(ctx, pillX, pillY, pillW, 60, frame.accentHex, 30, 8);
  ctx.fillStyle = INK;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, pillX + 26, pillY + 31, pillW - 52);
  ctx.restore();
}

/**
 * Renders any Lore Drop slide into a crisp 1080×1920 (9:16) shareable story PNG.
 * Never includes private wellbeing details unless `includeWellbeingInLore` is explicitly true.
 */
export async function renderLoreSlideImage(params: {
  slideId: LoreShareSlideId;
  stats: LoreStats;
  displayName: string;
  rest?: LoreRestStats | null;
  includeWellbeingInLore?: boolean;
  loreFrame?: LoreFrameDef | null;
  activeBadge?: string | null;
  pet?: LoreSharePetInfo | null;
}): Promise<Blob> {
  const {
    slideId,
    stats,
    displayName,
    rest = null,
    includeWellbeingInLore = false,
    loreFrame = null,
    activeBadge = null,
    pet = null,
  } = params;

  await waitForFontsReady(['Caveat']);
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  switch (slideId) {
    case 'intro':
      drawIntroSlide(ctx, stats, displayName, pet);
      break;
    case 'tasks':
      drawTasksSlide(ctx, stats);
      break;
    case 'personality':
      drawPersonalitySlide(ctx, stats);
      break;
    case 'focus':
      drawFocusSlide(ctx, stats);
      break;
    case 'habit':
      drawHabitSlide(ctx, stats);
      break;
    case 'snooze':
      drawSnoozeSlide(ctx, stats);
      break;
    case 'rest':
      if (rest) {
        drawRestSlide(ctx, stats, rest, includeWellbeingInLore);
      } else {
        drawSummarySlide(ctx, stats, displayName, pet);
      }
      break;
    case 'summary':
    default:
      drawSummarySlide(ctx, stats, displayName, pet);
      break;
  }

  if (loreFrame) {
    drawEquippedLoreFrame(ctx, loreFrame, activeBadge);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create image'))), 'image/png');
  });
}

/** Backwards-compatible wrapper rendering the summary card. */
export async function renderLoreShareImage(stats: LoreStats, displayName: string): Promise<Blob> {
  return renderLoreSlideImage({ slideId: 'summary', stats, displayName });
}

export function getLoreShareCaption(stats: LoreStats): string {
  return `my lore drop for ${stats.monthName} 📜 made with unprocrastinate`;
}

export function canNativeShareFiles(files: File[]): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (typeof nav.share !== 'function' || typeof nav.canShare !== 'function') return false;
  try {
    return nav.canShare({ files });
  } catch {
    return false;
  }
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Opens WhatsApp share link via anchor click (no window.open). */
export function openWhatsAppCaptionFallback(text: string): void {
  const href = `https://wa.me/?text=${encodeURIComponent(text)}`;
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Shares via the native share sheet when possible, otherwise downloads the PNG. */
export async function shareOrDownloadImage(blob: Blob, fileName: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'my lore drop', text: 'my month on Unprocrastinate 📜' });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'shared';
    }
  }
  triggerBlobDownload(blob, fileName);
  return 'downloaded';
}
