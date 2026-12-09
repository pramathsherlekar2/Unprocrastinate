import type {
  CalendarEvent,
  HypeContextTag,
  HypePackId,
  HypeQuote,
  TaskFont,
} from '../../types';

export interface BuiltInHypePack {
  id: Exclude<HypePackId, 'custom' | 'sidekick'>;
  emoji: string;
  label: string;
  tagline: string;
  defaultBgHex: string;
  defaultTextColor: string;
  defaultCollection: string;
  defaultContextTag: HypeContextTag;
  quotes: Array<{ text: string; author?: string }>;
}

export const HYPE_PACKS: BuiltInHypePack[] = [
  {
    id: 'exam_grind',
    emoji: '📝',
    label: 'exam grind',
    tagline: 'late-night syllabus lock-in energy',
    defaultBgHex: '#670626',
    defaultTextColor: '#FFFDD0',
    defaultCollection: 'before exams',
    defaultContextTag: 'exam',
    quotes: [
      { text: "You didn't come this far to only come this far." },
      { text: 'One more past paper today saves three panic attacks tomorrow.' },
      { text: 'Your future GPA is literally waiting on the next 45 minutes.' },
      { text: 'You do not have to feel ready to start Unit 1. You just start.' },
      { text: 'Future you walking out of that exam hall smiling is counting on you right now.' },
    ],
  },
  {
    id: 'discipline',
    emoji: '⚔️',
    label: 'discipline',
    tagline: 'do it tired, do it anyway',
    defaultBgHex: '#004F49',
    defaultTextColor: '#FFFDD0',
    defaultCollection: 'lock in',
    defaultContextTag: 'streak',
    quotes: [
      { text: 'Motivation is a flaky friend. Discipline actually shows up on time.' },
      { text: 'Five focused minutes beats two hours of guilty scrolling.' },
      { text: 'Hard days are where streaks are earned, not easy days.' },
      { text: 'Action cures the anxiety that overthinking creates.' },
      { text: 'Keep the promise you made to yourself this morning.' },
    ],
  },
  {
    id: 'self_love',
    emoji: '🩷',
    label: 'self-love',
    tagline: 'gentle hype for rough days',
    defaultBgHex: '#FFBDC5',
    defaultTextColor: '#3F292B',
    defaultCollection: 'for bad days',
    defaultContextTag: 'bad_day',
    quotes: [
      { text: 'Rest is part of the syllabus, not a betrayal of it.' },
      { text: 'A slow step forward still moves the needle. Be kind to yourself today.' },
      { text: 'You are allowed to be a work in progress and still be proud of how far you got.' },
      { text: 'One messy day does not erase weeks of quiet effort.' },
      { text: 'Drink water, unclench your jaw, and take just the next small step.' },
    ],
  },
  {
    id: 'career',
    emoji: '💼',
    label: 'career',
    tagline: 'internships, builds & bold moves',
    defaultBgHex: '#FEFFAF',
    defaultTextColor: '#3F292B',
    defaultCollection: 'lock in',
    defaultContextTag: 'daily',
    quotes: [
      { text: 'Send the cold email. Submit the application. Let them tell you yes.' },
      { text: 'Every senior engineer was once staring confused at their first error log.' },
      { text: 'Consistency in building beats perfection in planning.' },
      { text: 'Your weird side projects are going to open doors your grades alone cannot.' },
      { text: 'Bet on yourself loudly enough that opportunities find your address.' },
    ],
  },
  {
    id: 'genz_unhinged',
    emoji: '💀',
    label: 'gen z unhinged',
    tagline: 'chaotic honesty to snap out of snooze mode',
    defaultBgHex: '#CDBDFF',
    defaultTextColor: '#3F292B',
    defaultCollection: 'for bad days',
    defaultContextTag: 'bad_day',
    quotes: [
      { text: 'Put the phone down bestie, Instagram Reels is not paying your tuition.' },
      { text: 'Delulu is only solulu if you also open the PDF.' },
      { text: 'Lock in for 25 minutes or we are both telling your mom.' },
      { text: 'Academic weapon arc starts right after this deep breath.' },
      { text: 'Procrastinating makes a 20-minute task haunt you for 4 business days.' },
    ],
  },
];

export const HYPE_SUGGESTED_COLLECTIONS = [
  'for bad days',
  'before exams',
  'lock in',
  'morning boost',
];

export const HYPE_STICKER_PALETTES: {
  id: string;
  label: string;
  bgHex: string;
  textColor: string;
}[] = [
  { id: 'claret', label: 'claret', bgHex: '#670626', textColor: '#FFFDD0' },
  { id: 'tyrian', label: 'tyrian', bgHex: '#66023C', textColor: '#FFFDD0' },
  { id: 'teal', label: 'pine teal', bgHex: '#004F49', textColor: '#FFFDD0' },
  { id: 'lavender', label: 'lavender', bgHex: '#CDBDFF', textColor: '#3F292B' },
  { id: 'pink', label: 'soft pink', bgHex: '#FFBDC5', textColor: '#3F292B' },
  { id: 'blush', label: 'blush pop', bgHex: '#F4A2D0', textColor: '#3F292B' },
  { id: 'mindaro', label: 'mindaro', bgHex: '#FEFFAF', textColor: '#3F292B' },
  { id: 'powder', label: 'powder blue', bgHex: '#9ABCD7', textColor: '#3F292B' },
  { id: 'cream', label: 'cream', bgHex: '#FFFDD0', textColor: '#3F292B' },
];

export interface ContextQuotePick {
  quote: HypeQuote | null;
  reasonLabel: string | null;
  upcomingExamTitle: string | null;
}

export function selectContextAwareQuote(params: {
  quotes: HypeQuote[];
  events: CalendarEvent[];
  streak: number;
  dateKey: string;
  purpose?: 'home' | 'break' | 'snooze' | 'notification';
  seedOffset?: number;
}): ContextQuotePick {
  const { quotes, events, streak, dateKey, purpose = 'home', seedOffset = 0 } = params;
  if (quotes.length === 0) {
    return { quote: null, reasonLabel: null, upcomingExamTitle: null };
  }

  const nowMs = Date.now();
  const sevenDaysMs = nowMs + 7 * 86_400_000;
  const upcomingExam = events.find(
    (ev) =>
      ev.type === 'exam' &&
      ev.endAt.toMillis() >= nowMs &&
      ev.startAt.toMillis() <= sevenDaysMs
  );

  const daySeed = (Number(dateKey.replace(/-/g, '')) || 0) + seedOffset;
  const pickFrom = (pool: HypeQuote[]) => pool[Math.abs(daySeed) % pool.length];

  if (purpose === 'snooze') {
    const badDayOrKick = quotes.filter(
      (q) =>
        q.collections.some((c) => c.toLowerCase().includes('bad')) ||
        q.contextTags.includes('bad_day') ||
        q.pack === 'genz_unhinged' ||
        q.pack === 'discipline'
    );
    if (badDayOrKick.length > 0) {
      return {
        quote: pickFrom(badDayOrKick),
        reasonLabel: '💬 hype boost',
        upcomingExamTitle: upcomingExam?.title ?? null,
      };
    }
  }

  if (upcomingExam) {
    const examPool = quotes.filter(
      (q) =>
        q.collections.some((c) => c.toLowerCase().includes('exam')) ||
        q.contextTags.includes('exam') ||
        q.pack === 'exam_grind'
    );
    if (examPool.length > 0) {
      return {
        quote: pickFrom(examPool),
        reasonLabel: `📝 before ${upcomingExam.title}`,
        upcomingExamTitle: upcomingExam.title,
      };
    }
  }

  if (streak >= 3) {
    const streakPool = quotes.filter(
      (q) =>
        q.contextTags.includes('streak') ||
        q.pack === 'discipline' ||
        q.isFavorite
    );
    if (streakPool.length > 0) {
      return {
        quote: pickFrom(streakPool),
        reasonLabel: `🔥 ${streak}-day streak celebration`,
        upcomingExamTitle: upcomingExam?.title ?? null,
      };
    }
  }

  const favs = quotes.filter((q) => q.isFavorite);
  if (favs.length > 0) {
    return {
      quote: pickFrom(favs),
      reasonLabel: '⭐ favourite',
      upcomingExamTitle: upcomingExam?.title ?? null,
    };
  }

  return {
    quote: pickFrom(quotes),
    reasonLabel: '💬 your hype wall',
    upcomingExamTitle: upcomingExam?.title ?? null,
  };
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

function wrapStoryLines(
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

function fontCanvasExpr(font: TaskFont, size: number, weight = 800): string {
  return `${weight} ${size}px "${font}", Caveat, "Plus Jakarta Sans", sans-serif`;
}

export async function downloadHypeStoryImage(quote: HypeQuote): Promise<void> {
  const { waitForFontsReady } = await import('../../lib/fontLoader');
  await waitForFontsReady([quote.font]);
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Outer story canvas background (cream + subtle accent pattern)
  ctx.fillStyle = '#FFFDD0';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(63, 41, 43, 0.08)';
  for (let gx = 40; gx < width; gx += 48) {
    for (let gy = 40; gy < height; gy += 48) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Top decorative pill
  drawRoundedRect(ctx, 110, 150, 320, 62, 31);
  ctx.fillStyle = '#FEFFAF';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#3F292B';
  ctx.stroke();

  ctx.fillStyle = '#3F292B';
  ctx.font = '500 24px "DM Mono", monospace';
  ctx.fillText('💬 hype wall', 152, 190);

  // Main Quote Sticker Card
  const cardX = 96;
  const cardY = 340;
  const cardW = width - 192;
  const cardH = 1080;

  // Hard offset shadow
  drawRoundedRect(ctx, cardX + 18, cardY + 18, cardW, cardH, 48);
  ctx.fillStyle = '#3F292B';
  ctx.fill();

  // Card face
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.fillStyle = quote.bgHex || '#670626';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#3F292B';
  ctx.stroke();

  // Top tape sticker
  drawRoundedRect(ctx, width / 2 - 90, cardY - 24, 180, 48, 12);
  ctx.fillStyle = '#CDBDFF';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#3F292B';
  ctx.stroke();

  // Quote marks & body
  ctx.fillStyle = quote.textColor || '#FFFDD0';
  const fontSize = quote.text.length > 180 ? 50 : quote.text.length > 100 ? 58 : 68;
  ctx.font = fontCanvasExpr(quote.font, fontSize, 800);
  const lines = wrapStoryLines(ctx, `“${quote.text}”`, cardW - 140).slice(0, 10);
  const lineH = Math.round(fontSize * 1.28);
  const totalTextH = lines.length * lineH;
  const startY = cardY + Math.max(220, Math.floor((cardH - totalTextH) / 2));

  lines.forEach((line, idx) => {
    ctx.fillText(line, cardX + 70, startY + idx * lineH);
  });

  if (quote.author) {
    ctx.font = '500 30px "DM Mono", monospace';
    ctx.fillText(`— ${quote.author}`, cardX + 70, cardY + cardH - 130);
  }

  if (quote.collections.length > 0) {
    ctx.font = '500 24px "DM Mono", monospace';
    ctx.fillText(
      quote.collections.map((c) => `#${c}`).slice(0, 3).join('  '),
      cardX + 70,
      cardY + cardH - 72
    );
  }

  // Bottom Unprocrastinate App Logo + Wordmark
  const logoSize = 92;
  const logoX = width / 2 - 245;
  const logoY = 1620;

  // Logo shadow
  drawRoundedRect(ctx, logoX + 7, logoY + 7, logoSize, logoSize, 26);
  ctx.fillStyle = '#3F292B';
  ctx.fill();

  // Logo lavender rounded box
  drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 26);
  ctx.fillStyle = '#CDBDFF';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#3F292B';
  ctx.stroke();

  // Hand-drawn U mark inside logo
  ctx.beginPath();
  ctx.moveTo(logoX + 28, logoY + 26);
  ctx.lineTo(logoX + 28, logoY + 52);
  ctx.quadraticCurveTo(logoX + 28, logoY + 72, logoX + 46, logoY + 72);
  ctx.quadraticCurveTo(logoX + 64, logoY + 72, logoX + 64, logoY + 52);
  ctx.lineTo(logoX + 64, logoY + 26);
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3F292B';
  ctx.stroke();

  // Wordmark
  ctx.fillStyle = '#3F292B';
  ctx.font = '800 42px Unbounded, sans-serif';
  ctx.fillText('Unprocrastinate', logoX + logoSize + 24, logoY + 58);

  ctx.font = '500 20px "DM Mono", monospace';
  ctx.fillStyle = 'rgba(63, 41, 43, 0.72)';
  ctx.fillText('stop scrolling. start doing. ✨', logoX + logoSize + 24, logoY + 88);

  const link = document.createElement('a');
  link.download = 'Unprocrastinate-hype-story.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}
