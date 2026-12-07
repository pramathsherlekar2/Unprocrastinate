import type { LoreStats } from './loreUtils';
import { formatHoursShort } from './loreUtils';

const W = 1080;
const H = 1920;
const INK = '#3F292B';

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

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startSize: number, weight = 800) {
  let size = startSize;
  do {
    ctx.font = `${weight} ${size}px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 4;
  } while (size > 24);
  return size;
}

/** Draws a 9:16 story image of the summary card from real stats. */
export async function renderLoreShareImage(stats: LoreStats, displayName: string): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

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

  // Header
  ctx.fillStyle = INK;
  ctx.font = "500 40px 'DM Mono', ui-monospace, monospace";
  ctx.fillText('📜 lore drop', 90, 150);
  const title = `${displayName}'s ${stats.monthName}`;
  ctx.fillStyle = INK;
  fitText(ctx, title, W - 180, 92);
  ctx.fillText(title, 90, 270);
  fitText(ctx, 'lore', W - 180, 92);
  ctx.fillText('lore ✨', 90, 380);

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
    const y = 480 + Math.floor(i / 2) * (tileH + 60);
    stickerBox(ctx, x, y, tileW, tileH, t.fill);
    ctx.fillStyle = INK;
    fitText(ctx, t.value, tileW - 80, 120);
    ctx.fillText(t.value, x + 40, y + 160);
    ctx.font = "500 34px 'DM Mono', ui-monospace, monospace";
    ctx.fillText(t.label, x + 40, y + 240, tileW - 80);
  });

  // Personality band
  const bandY = 1200;
  stickerBox(ctx, 90, bandY, W - 180, 260, '#670626');
  ctx.fillStyle = '#FFBDC5';
  ctx.font = "500 34px 'DM Mono', ui-monospace, monospace";
  ctx.fillText('personality', 140, bandY + 80);
  ctx.fillStyle = '#FFFDD0';
  const persona = stats.personality ? `${stats.personality.emoji} ${stats.personality.title}` : '✨ just getting started';
  fitText(ctx, persona, W - 280, 64);
  ctx.fillText(persona, 140, bandY + 170);
  if (stats.peak) {
    ctx.font = "600 40px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`${stats.peak.emoji} ${stats.peak.title}`, 140, bandY + 228);
  }

  // Footer
  ctx.fillStyle = INK;
  ctx.font = "800 56px 'Unbounded', 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText('Unprocrastinate', 90, 1680);
  ctx.font = "500 36px 'DM Mono', ui-monospace, monospace";
  ctx.fillText('stop scrolling. start doing.', 90, 1750);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create image'))), 'image/png');
  });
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
