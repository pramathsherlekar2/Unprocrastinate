import type {
  StudyCheatSheet,
  StudyFlashcard,
  StudyMockTest,
  StudyPracticeSet,
  StudyQuizSet,
} from '../../types';

/**
 * Study Lab export helpers. Everything runs in the browser using only the
 * user's own data: no uploads, no new libraries.
 */

export type ExportKind = 'flashcards' | 'quiz' | 'practice' | 'notes' | 'mock';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function safeFileName(name: string): string {
  return (
    name
      .normalize('NFKD')
      .replace(/[^\p{L}\p{N} ._-]+/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80) || 'study-export'
  );
}

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function csvCell(text: string): string {
  const t = String(text ?? '').replace(/\r?\n/g, ' ');
  return /[",]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

function oneLine(text: string): string {
  return String(text ?? '').replace(/[\t\r\n]+/g, ' ').trim();
}

/* ---------------- downloads, copy, share ---------------- */

export function downloadText(fileName: string, content: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function copyText(content: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(content);
    return true;
  } catch {
    return false;
  }
}

export function canShareFiles(): boolean {
  try {
    const probe = new File(['x'], 'x.txt', { type: 'text/plain' });
    return typeof navigator.share === 'function' && Boolean(navigator.canShare?.({ files: [probe] }));
  } catch {
    return false;
  }
}

export async function shareText(fileName: string, content: string, title: string): Promise<boolean> {
  try {
    const file = new File([content], fileName, { type: 'text/plain' });
    await navigator.share({ files: [file], title });
    return true;
  } catch {
    return false;
  }
}

/* ---------------- flashcards ---------------- */

export function flashcardsToCsv(cards: StudyFlashcard[]): string {
  return ['front,back,topic', ...cards.map((c) => [c.front, c.back, c.topicTitle].map(csvCell).join(','))].join('\n');
}

/** Anki "Import file": one note per line, front<TAB>back. */
export function flashcardsToAnki(cards: StudyFlashcard[]): string {
  return [
    '#separator:tab',
    '#html:false',
    ...cards.map((c) => `${oneLine(c.front)}\t${oneLine(c.back)}`),
  ].join('\n');
}

export function flashcardsToMarkdown(title: string, cards: StudyFlashcard[]): string {
  return [
    `# ${title}`,
    '',
    ...cards.map((c, i) => `**${i + 1}. ${oneLine(c.front)}**\n\n${c.back.trim()}\n`),
  ].join('\n');
}

function flashcardsHtml(cards: StudyFlashcard[]): string {
  return `<div class="cards">${cards
    .map(
      (c, i) => `<div class="card"><div class="q"><span class="n">${i + 1}</span>${escapeHtml(c.front)}</div><div class="a">${escapeHtml(
        c.back
      )}</div>${c.topicTitle ? `<div class="tag">${escapeHtml(c.topicTitle)}</div>` : ''}</div>`
    )
    .join('')}</div>`;
}

/* ---------------- quiz (MCQ) ---------------- */

export function quizToMarkdown(title: string, quiz: StudyQuizSet, withAnswers: boolean): string {
  const lines = [`# ${title}`, ''];
  quiz.questions.forEach((q, i) => {
    lines.push(`**Q${i + 1}. ${q.question.trim()}**`);
    q.options.forEach((o, oi) => lines.push(`- ${LETTERS[oi] ?? oi + 1}) ${o}`));
    lines.push('');
  });
  if (withAnswers) {
    lines.push('## Answer key', '');
    quiz.questions.forEach((q, i) => {
      lines.push(`**Q${i + 1}: ${LETTERS[q.correctIndex] ?? q.correctIndex + 1}**${q.explanation ? ` — ${q.explanation.trim()}` : ''}`);
      lines.push('');
    });
  }
  return lines.join('\n');
}

function quizHtml(quiz: StudyQuizSet, withAnswers: boolean): string {
  const qs = quiz.questions
    .map(
      (q, i) => `<div class="qblock"><p class="qq"><b>Q${i + 1}.</b> ${escapeHtml(q.question)}</p><ol class="opts" type="A">${q.options
        .map((o) => `<li>${escapeHtml(o)}</li>`)
        .join('')}</ol></div>`
    )
    .join('');
  const key = withAnswers
    ? `<section class="key"><h2>Answer key</h2>${quiz.questions
        .map(
          (q, i) => `<p><b>Q${i + 1}: ${LETTERS[q.correctIndex] ?? q.correctIndex + 1}</b>${
            q.explanation ? ` — ${escapeHtml(q.explanation)}` : ''
          }</p>`
        )
        .join('')}</section>`
    : '';
  return qs + key;
}

/* ---------------- practice (2/5/10 marks) ---------------- */

export function practiceToMarkdown(title: string, set: StudyPracticeSet, withAnswers: boolean): string {
  const lines = [`# ${title}`, ''];
  set.questions.forEach((q, i) => {
    lines.push(`**Q${i + 1}. (${q.marks} marks) ${q.question.trim()}**`, '');
    if (withAnswers) {
      if (q.markingPoints.length) {
        lines.push('Marking points:');
        q.markingPoints.forEach((p) => lines.push(`- ${p}`));
      }
      lines.push('', `Model answer: ${q.modelAnswer.trim()}`, '');
    }
  });
  return lines.join('\n');
}

function practiceHtml(set: StudyPracticeSet, withAnswers: boolean): string {
  return set.questions
    .map(
      (q, i) => `<div class="qblock"><p class="qq"><b>Q${i + 1}.</b> <span class="marks">[${q.marks} marks]</span> ${escapeHtml(
        q.question
      )}</p>${
        withAnswers
          ? `${q.markingPoints.length ? `<ul>${q.markingPoints.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>` : ''}<div class="answer"><b>Model answer:</b> ${escapeHtml(
              q.modelAnswer
            )}</div>`
          : `<div class="lines" style="height:${q.marks >= 10 ? 220 : q.marks >= 5 ? 130 : 60}px"></div>`
      }</div>`
    )
    .join('');
}

/* ---------------- mock test ---------------- */

export function mockToMarkdown(test: StudyMockTest, withAnswers: boolean): string {
  const lines = [
    `# ${test.title}`,
    '',
    `Time: ${test.durationMinutes} minutes · Total marks: ${test.totalMarks}`,
    '',
  ];
  test.questions.forEach((q, i) => {
    lines.push(`**Q${i + 1}. (${q.marks} marks) ${q.question.trim()}**`);
    q.options.forEach((o, oi) => lines.push(`- ${LETTERS[oi] ?? oi + 1}) ${o}`));
    lines.push('');
  });
  if (withAnswers) {
    lines.push('## Answers & marking guide', '');
    test.questions.forEach((q, i) => {
      const ans = q.kind === 'mcq' && q.correctIndex !== null ? `${LETTERS[q.correctIndex] ?? q.correctIndex + 1} — ` : '';
      lines.push(`**Q${i + 1}:** ${ans}${q.explanationOrRubric.trim()}`, '');
    });
  }
  return lines.join('\n');
}

function mockHtml(test: StudyMockTest, withAnswers: boolean): string {
  const head = `<p class="meta-line">Time: <b>${test.durationMinutes} minutes</b> · Total marks: <b>${test.totalMarks}</b> · Name: ____________________</p>`;
  const qs = test.questions
    .map(
      (q, i) => `<div class="qblock"><p class="qq"><b>Q${i + 1}.</b> <span class="marks">[${q.marks} marks]</span> ${escapeHtml(q.question)}</p>${
        q.options.length
          ? `<ol class="opts" type="A">${q.options.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ol>`
          : withAnswers
          ? ''
          : `<div class="lines" style="height:${q.marks >= 10 ? 220 : 120}px"></div>`
      }</div>`
    )
    .join('');
  const key = withAnswers
    ? `<section class="key"><h2>Answers &amp; marking guide</h2>${test.questions
        .map((q, i) => {
          const ans = q.kind === 'mcq' && q.correctIndex !== null ? `${LETTERS[q.correctIndex] ?? q.correctIndex + 1} — ` : '';
          return `<p><b>Q${i + 1}:</b> ${escapeHtml(ans)}${escapeHtml(q.explanationOrRubric)}</p>`;
        })
        .join('')}</section>`
    : '';
  return head + qs + key;
}

/* ---------------- cheat sheet ---------------- */

export function cheatSheetToMarkdown(note: StudyCheatSheet): string {
  if (note.cheatSheetMarkdown.trim()) {
    return note.cheatSheetMarkdown.trim().startsWith('#')
      ? note.cheatSheetMarkdown.trim()
      : `# ${note.title}\n\n${note.cheatSheetMarkdown.trim()}`;
  }
  const lines = [`# ${note.title}`, ''];
  if (note.keyFormulas.length) lines.push('## Key formulas', ...note.keyFormulas.map((f) => `- ${f}`), '');
  if (note.bulletSummary.length) lines.push('## Summary', ...note.bulletSummary.map((b) => `- ${b}`), '');
  if (note.commonTraps.length) lines.push('## Common traps', ...note.commonTraps.map((t) => `- ${t}`), '');
  return lines.join('\n');
}

/** Tiny, safe Markdown → HTML (headings, lists, bold, italics, inline code, code blocks). */
function markdownToHtml(md: string): string {
  const inline = (t: string) =>
    escapeHtml(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  let inCode = false;
  const closeList = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  for (const raw of md.split(/\r?\n/)) {
    if (raw.trim().startsWith('```')) {
      closeList();
      out.push(inCode ? '</pre>' : '<pre>');
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      out.push(escapeHtml(raw));
      continue;
    }
    const line = raw.trimEnd();
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    const ul = /^\s*[-*•]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (h) {
      closeList();
      const level = Math.min(4, h[1].length + 1);
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
    } else if (ul || ol) {
      const want = ul ? 'ul' : 'ol';
      if (list !== want) {
        closeList();
        out.push(`<${want}>`);
        list = want;
      }
      out.push(`<li>${inline((ul ?? ol)![1])}</li>`);
    } else if (!line.trim()) {
      closeList();
    } else {
      closeList();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  if (inCode) out.push('</pre>');
  return out.join('\n');
}

function cheatSheetHtml(note: StudyCheatSheet): string {
  return `<div class="sheet">${markdownToHtml(cheatSheetToMarkdown(note).replace(/^#\s+.*\n?/, ''))}</div>`;
}

/* ---------------- printable page (save as PDF) ---------------- */

const PRINT_CSS = `
*{box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#111;background:#fff;margin:0;padding:24px;font-size:12.5pt;line-height:1.45}
header{border-bottom:2px solid #111;margin-bottom:16px;padding-bottom:8px}
header .brand{font-size:9pt;letter-spacing:.08em;text-transform:uppercase;color:#555}
header h1{font-size:18pt;margin:4px 0 2px}
header .sub{font-size:10pt;color:#444}
h2{font-size:14pt;margin:18px 0 6px}h3{font-size:12.5pt;margin:14px 0 4px}h4{font-size:11.5pt;margin:10px 0 4px}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.card{border:1.5px solid #111;border-radius:10px;padding:10px 12px;break-inside:avoid}
.card .q{font-weight:700;margin-bottom:6px}.card .n{display:inline-block;min-width:20px;color:#666;font-weight:600}
.card .a{border-top:1px dashed #999;padding-top:6px;white-space:pre-wrap}
.card .tag{font-size:8.5pt;color:#666;margin-top:6px}
.qblock{break-inside:avoid;margin:0 0 12px}.qq{margin:0 0 4px}.marks{color:#555;font-size:10pt}
.opts{margin:2px 0 0 22px;padding:0}.opts li{margin:2px 0}
.lines{border-bottom:1px solid #bbb;background:repeating-linear-gradient(#fff 0 27px,#ccc 27px 28px)}
.answer{white-space:pre-wrap;margin-top:4px}
.key{break-before:page}.key p{margin:6px 0}
.meta-line{margin:0 0 14px}
.sheet{columns:2;column-gap:22px;font-size:11pt}.sheet h2,.sheet h3{break-after:avoid}
pre,code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10pt;background:#f3f3f3;border-radius:4px}
pre{padding:8px;white-space:pre-wrap}code{padding:0 3px}
footer{margin-top:20px;font-size:9pt;color:#777;text-align:center}
.noprint{position:sticky;top:0;background:#fffbe0;border:2px solid #111;border-radius:12px;padding:10px 12px;margin-bottom:16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:11pt}
.noprint button{font:inherit;font-weight:700;border:2px solid #111;border-radius:10px;background:#670626;color:#fffdd0;padding:6px 14px;cursor:pointer}
@media print{.noprint{display:none}body{padding:0}@page{margin:14mm}}
@media (max-width:640px){.cards{grid-template-columns:1fr}.sheet{columns:1}}
`;

export function buildPrintableHtml(params: {
  kind: ExportKind;
  title: string;
  subject: string;
  withAnswers: boolean;
  flashcards?: StudyFlashcard[];
  quiz?: StudyQuizSet;
  practice?: StudyPracticeSet;
  note?: StudyCheatSheet;
  mock?: StudyMockTest;
}): string {
  const { kind, title, subject, withAnswers } = params;
  let body = '';
  if (kind === 'flashcards' && params.flashcards) body = flashcardsHtml(params.flashcards);
  if (kind === 'quiz' && params.quiz) body = quizHtml(params.quiz, withAnswers);
  if (kind === 'practice' && params.practice) body = practiceHtml(params.practice, withAnswers);
  if (kind === 'notes' && params.note) body = cheatSheetHtml(params.note);
  if (kind === 'mock' && params.mock) body = mockHtml(params.mock, withAnswers);
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(
    title
  )}</title><style>${PRINT_CSS}</style></head><body>
<div class="noprint"><span>choose <b>Save as PDF</b> as the printer to download a PDF.</span><button onclick="window.print()">print / save as PDF</button></div>
<header><div class="brand">Unprocrastinate · study lab</div><h1>${escapeHtml(title)}</h1><div class="sub">${escapeHtml(subject)} · ${escapeHtml(
    date
  )}</div></header>
${body}
<footer>made with Unprocrastinate</footer>
</body></html>`;
}

/**
 * Opens the printable page in a new tab (so the student can preview and pick
 * "Save as PDF"). Falls back to printing through a hidden frame when popups
 * are blocked.
 */
export function openPrintable(html: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  if (win) {
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }
  URL.revokeObjectURL(url);
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } finally {
      setTimeout(() => frame.remove(), 2000);
    }
  }, 300);
}
