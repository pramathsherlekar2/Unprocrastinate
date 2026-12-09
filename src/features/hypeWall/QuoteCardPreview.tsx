import React, { useEffect, useRef } from 'react';
import { ensureFontsLoaded } from '../../lib/fontLoader';
import { TASK_FONTS } from '../../types';
import {
  QUOTE_CARD_TEMPLATES,
  type QuoteCardTemplateId,
} from './quoteCardCatalog';

interface QuoteCardPreviewProps {
  text: string;
  templateId: QuoteCardTemplateId;
  smallLead?: string;
  highlightWord?: string;
  author?: string | null;
  aspect?: 'tall' | 'portrait' | 'square';
  size?: 'grid' | 'modal';
  className?: string;
}

const SparkleSvg: React.FC<{ color?: string; className?: string }> = ({
  color = 'currentColor',
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 24 24" className={className} fill={color} aria-hidden="true">
    <path d="M12 1.5L14.5 9.5L22.5 12L14.5 14.5L12 22.5L9.5 14.5L1.5 12L9.5 9.5L12 1.5Z" />
  </svg>
);

function getCssFamily(fontId: string): string {
  return TASK_FONTS.find((f) => f.id === fontId)?.cssFamily || "'Plus Jakarta Sans', sans-serif";
}

function splitHighlightedWords(text: string, preferred?: string) {
  const tokens = text.split(' ');
  let target = (preferred || '').toLowerCase().replace(/[^\w'-]/g, '');
  if (!target || !tokens.some((t) => t.toLowerCase().replace(/[^\w'-]/g, '') === target)) {
    const candidate = tokens.find((t) => t.replace(/[^\w'-]/g, '').length >= 5) || tokens[Math.floor(tokens.length / 2)] || '';
    target = candidate.toLowerCase().replace(/[^\w'-]/g, '');
  }
  return { tokens, target };
}

export const QuoteCardPreview: React.FC<QuoteCardPreviewProps> = ({
  text,
  templateId,
  smallLead,
  highlightWord,
  author,
  aspect,
  size = 'grid',
  className = '',
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const meta =
    QUOTE_CARD_TEMPLATES.find((t) => t.id === templateId) ?? QUOTE_CARD_TEMPLATES[0];

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      ensureFontsLoaded([meta.font, meta.secondaryFont]);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          ensureFontsLoaded([meta.font, meta.secondaryFont]);
          observer.disconnect();
        }
      },
      { rootMargin: '120px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [meta.font, meta.secondaryFont]);

  const effectiveAspect = aspect ?? meta.aspect;
  const minHeightClass =
    size === 'modal'
      ? 'aspect-[4/5] w-full max-w-[380px] mx-auto'
      : effectiveAspect === 'tall'
      ? 'min-h-[270px] sm:min-h-[300px]'
      : effectiveAspect === 'portrait'
      ? 'min-h-[230px] sm:min-h-[260px]'
      : 'min-h-[195px] sm:min-h-[220px]';

  const mainFontCss = getCssFamily(meta.font);
  const secondaryFontCss = meta.secondaryFont ? getCssFamily(meta.secondaryFont) : undefined;
  const textSizeClass =
    size === 'modal'
      ? 'text-[1.45rem] sm:text-[1.65rem]'
      : 'text-[1.0625rem] sm:text-[1.25rem]';

  if (templateId === 'kraft-sparkle') {
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] p-5 flex flex-col justify-between ${minHeightClass} ${className}`}
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(255,244,224,0.35), transparent 45%), radial-gradient(circle at 80% 75%, rgba(92,62,33,0.22), transparent 52%), linear-gradient(135deg, #D5B58D 0%, #C39D70 50%, #B48C5C 100%)',
          color: '#1B4332',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(28deg, rgba(63,41,43,0.12) 0 1px, transparent 1px 18px), repeating-linear-gradient(-42deg, rgba(255,253,208,0.2) 0 1px, transparent 1px 22px)',
          }}
        />
        <div className="relative flex justify-start">
          <SparkleSvg color="#1B4332" className="w-6 h-6" />
        </div>
        <p
          style={{ fontFamily: mainFontCss }}
          className={`relative text-center font-bold leading-snug px-1 py-4 ${textSizeClass}`}
        >
          {text}
        </p>
        <div className="relative flex items-end justify-between gap-2">
          <span className="font-mono-label text-[0.6875rem] opacity-75">
            {author ? `— ${author}` : 'unprocrastinate'}
          </span>
          <SparkleSvg color="#1B4332" className="w-5 h-5 shrink-0" />
        </div>
      </div>
    );
  }

  if (templateId === 'grass-motion') {
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] p-5 flex flex-col justify-between ${minHeightClass} ${className}`}
        style={{
          background:
            'radial-gradient(circle at 25% 25%, rgba(116,198,157,0.55), transparent 52%), radial-gradient(circle at 80% 70%, rgba(82,183,136,0.45), transparent 55%), linear-gradient(155deg, #133A26 0%, #1F5C3B 52%, #0F2E1E 100%)',
          color: '#FEFFAF',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(254,255,175,0.16) 0 8px, transparent 8px 26px)',
            filter: 'blur(3px)',
          }}
        />
        <div className="relative flex-1 flex flex-col justify-center gap-1.5 py-3">
          <span
            style={{ fontFamily: secondaryFontCss || mainFontCss }}
            className="text-[0.8125rem] font-semibold opacity-90"
          >
            {smallLead || 'note to self:'}
          </span>
          <p
            style={{ fontFamily: mainFontCss }}
            className={`font-extrabold leading-tight ${textSizeClass}`}
          >
            {text}
          </p>
        </div>
        <span className="relative font-mono-label text-[0.6875rem] opacity-75">
          {author ? `— ${author}` : 'unprocrastinate'}
        </span>
      </div>
    );
  }

  if (templateId === 'washi-note') {
    return (
      <div
        ref={cardRef}
        className={`relative overflow-visible rounded-[22px] border-2 border-[#3F292B] bg-[#FFFDF2] p-5 pt-7 flex flex-col justify-between text-[#3F292B] ${minHeightClass} ${className}`}
      >
        <div
          aria-hidden="true"
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-2 w-24 h-5 rounded-sm border border-[#3F292B]/60 opacity-90"
          style={{
            background:
              'repeating-linear-gradient(45deg, #F4A2D0 0 8px, #CDBDFF 8px 16px)',
          }}
        />
        <div className="flex-1 flex items-center justify-center py-3">
          <p
            style={{ fontFamily: mainFontCss }}
            className={`text-center font-bold leading-snug ${
              size === 'modal' ? 'text-[1.9rem]' : 'text-[1.35rem] sm:text-[1.5rem]'
            }`}
          >
            {text}
          </p>
        </div>
        <span className="font-mono-label text-[0.6875rem] text-center text-[#3F292B]/70">
          {author ? `— ${author}` : 'unprocrastinate'}
        </span>
      </div>
    );
  }

  if (templateId === 'dark-academia') {
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] p-4 flex flex-col justify-between ${minHeightClass} ${className}`}
        style={{
          background: 'radial-gradient(circle at center, #38231E 0%, #1B100E 100%)',
          color: '#E6C67C',
        }}
      >
        <div className="flex-1 rounded-[14px] border border-[#E6C67C]/45 p-3.5 flex flex-col justify-between">
          <p className="font-mono-label text-[0.625rem] text-center tracking-widest opacity-80">
            ✦ EX LIBRIS ✦
          </p>
          <p
            style={{ fontFamily: mainFontCss }}
            className={`text-center font-bold leading-snug py-3 ${textSizeClass}`}
          >
            “{text}”
          </p>
          <p className="font-mono-label text-[0.6875rem] text-center opacity-75">
            {author ? `— ${author}` : 'unprocrastinate'}
          </p>
        </div>
      </div>
    );
  }

  if (templateId === 'y2k-chrome') {
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] p-5 flex flex-col justify-between ${minHeightClass} ${className}`}
        style={{
          background:
            'linear-gradient(140deg, #E8EDFF 0%, #B8C4F8 32%, #F8F9FF 58%, #EBC6F2 82%, #9EB8E8 100%)',
          color: '#2B1F3A',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-4 rounded-full border-2 border-white/75 -rotate-12 pointer-events-none"
        />
        <div className="relative flex items-center justify-between">
          <SparkleSvg color="#2B1F3A" className="w-5 h-5" />
          <SparkleSvg color="#FFFFFF" className="w-4 h-4" />
        </div>
        <p
          style={{ fontFamily: mainFontCss }}
          className={`relative text-center font-bold leading-snug py-3 ${textSizeClass}`}
        >
          {text}
        </p>
        <div className="relative flex items-center justify-between">
          <span className="font-mono-label text-[0.6875rem] opacity-75">
            {author ? `— ${author}` : 'unprocrastinate'}
          </span>
          <SparkleSvg color="#2B1F3A" className="w-5 h-5" />
        </div>
      </div>
    );
  }

  if (templateId === 'pastel-aura') {
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] p-5 flex flex-col justify-between text-[#3F292B] ${minHeightClass} ${className}`}
        style={{
          background:
            'radial-gradient(circle at 20% 25%, rgba(255,189,197,0.85), transparent 55%), radial-gradient(circle at 82% 30%, rgba(205,189,255,0.85), transparent 55%), radial-gradient(circle at 45% 88%, rgba(202,209,131,0.65), transparent 55%), #FFF4F8',
        }}
      >
        <div className="flex-1 flex items-center justify-center py-4">
          <p
            style={{ fontFamily: mainFontCss }}
            className={`text-center font-bold leading-snug ${textSizeClass}`}
          >
            {text}
          </p>
        </div>
        <span className="font-mono-label text-[0.6875rem] text-center text-[#3F292B]/70">
          {author ? `— ${author}` : 'unprocrastinate'}
        </span>
      </div>
    );
  }

  if (templateId === 'polaroid-aura') {
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[20px] border-2 border-[#3F292B] bg-white p-3.5 pb-4 flex flex-col justify-between text-[#3F292B] ${minHeightClass} ${className}`}
      >
        <div
          className="w-full aspect-[4/3] rounded-[10px] border-2 border-[#3F292B] relative overflow-hidden mb-3 shrink-0"
          style={{
            background:
              'radial-gradient(circle at 30% 35%, rgba(254,255,175,0.9), transparent 55%), radial-gradient(circle at 75% 75%, rgba(103,6,38,0.42), transparent 52%), linear-gradient(135deg, #9ABCD7 0%, #CDBDFF 55%, #F4A2D0 100%)',
          }}
        />
        <p
          style={{ fontFamily: mainFontCss }}
          className={`text-center font-bold leading-snug px-1 flex-1 flex items-center justify-center ${
            size === 'modal' ? 'text-[1.45rem]' : 'text-[1.0625rem] sm:text-[1.1875rem]'
          }`}
        >
          {text}
        </p>
        <span className="font-mono-label text-[0.6875rem] text-center text-[#3F292B]/70 mt-2">
          {author ? `— ${author}` : 'unprocrastinate'}
        </span>
      </div>
    );
  }

  if (templateId === 'newspaper-ransom') {
    const words = text.split(/\s+/);
    const cutoutPalette = [
      { bg: '#3F292B', fg: '#FFFDD0', f: "'Archivo Black', sans-serif", rot: '-1.5deg' },
      { bg: '#FFFFFF', fg: '#3F292B', f: "'Playfair Display', serif", rot: '1.5deg' },
      { bg: '#FEFFAF', fg: '#3F292B', f: "'Space Mono', monospace", rot: '-1deg' },
      { bg: '#670626', fg: '#FFFDD0', f: "'Bricolage Grotesque', sans-serif", rot: '2deg' },
      { bg: '#FFBDC5', fg: '#3F292B', f: "'Syne', sans-serif", rot: '-2deg' },
    ];
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] bg-[#EFEADF] p-4 flex flex-col justify-between text-[#3F292B] ${minHeightClass} ${className}`}
      >
        <div className="border-b border-[#3F292B]/35 pb-1.5 text-center font-mono-label text-[0.625rem] tracking-widest uppercase">
          daily unprocrastinate zine
        </div>
        <div className="flex-1 flex flex-wrap items-center justify-center content-center gap-1.5 py-3">
          {words.map((w, i) => {
            const st = cutoutPalette[i % cutoutPalette.length];
            return (
              <span
                key={`${w}-${i}`}
                style={{
                  backgroundColor: st.bg,
                  color: st.fg,
                  fontFamily: st.f,
                  transform: `rotate(${st.rot})`,
                }}
                className={`px-2 py-0.5 border border-[#3F292B] font-bold leading-tight ${
                  size === 'modal' ? 'text-[1.2rem]' : 'text-[0.875rem] sm:text-[1rem]'
                }`}
              >
                {w}
              </span>
            );
          })}
        </div>
        <span className="font-mono-label text-[0.6875rem] text-center text-[#3F292B]/75">
          {author ? `— ${author}` : 'unprocrastinate'}
        </span>
      </div>
    );
  }

  if (templateId === 'noir-highlight') {
    const { tokens, target } = splitHighlightedWords(text, highlightWord);
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] bg-[#141417] text-[#FFFDD0] p-5 flex flex-col justify-between ${minHeightClass} ${className}`}
      >
        <div className="flex-1 flex items-center justify-center py-4">
          <p
            style={{ fontFamily: mainFontCss }}
            className={`text-center font-bold leading-relaxed ${textSizeClass}`}
          >
            {tokens.map((tok, i) => {
              const clean = tok.toLowerCase().replace(/[^\w'-]/g, '');
              const isMatch = target && clean === target;
              return (
                <React.Fragment key={`${tok}-${i}`}>
                  {isMatch ? (
                    <span className="inline-block rounded-lg bg-[#FEFFAF] text-[#141417] px-2 py-0.5 mx-0.5">
                      {tok}
                    </span>
                  ) : (
                    tok
                  )}
                  {i < tokens.length - 1 ? ' ' : ''}
                </React.Fragment>
              );
            })}
          </p>
        </div>
        <span className="font-mono-label text-[0.6875rem] text-center text-[#FFFDD0]/70">
          {author ? `— ${author}` : 'unprocrastinate'}
        </span>
      </div>
    );
  }

  if (templateId === 'cork-sticky') {
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] p-4 flex flex-col justify-between ${minHeightClass} ${className}`}
        style={{
          background:
            'radial-gradient(rgba(92,55,28,0.22) 1.5px, transparent 1.5px), radial-gradient(rgba(255,232,200,0.22) 1px, transparent 1px), #C48D5C',
          backgroundSize: '14px 14px, 19px 19px, auto',
        }}
      >
        <div className="flex-1 flex items-center justify-center py-2">
          <div className="w-full rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] p-4 shadow-[4px_4px_0_#3F292B] -rotate-1 relative">
            <span
              aria-hidden="true"
              className="block w-4 h-4 rounded-full bg-[#670626] border-2 border-[#3F292B] mx-auto mb-2.5"
            />
            <p
              style={{ fontFamily: mainFontCss }}
              className={`text-center font-bold leading-snug ${textSizeClass}`}
            >
              {text}
            </p>
          </div>
        </div>
        <span className="font-mono-label text-[0.6875rem] text-center text-[#3F292B] font-bold">
          {author ? `— ${author}` : 'unprocrastinate'}
        </span>
      </div>
    );
  }

  if (templateId === 'sunset-stripes') {
    return (
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] bg-[#FFF2D6] p-4 flex flex-col justify-between ${minHeightClass} ${className}`}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-5 space-y-0 pointer-events-none">
          {['#670626', '#A62C2B', '#D95D39', '#F18F01', '#F4C95D'].map((hex) => (
            <div key={hex} className="h-6 w-full" style={{ backgroundColor: hex }} />
          ))}
        </div>
        <div className="relative flex-1 flex items-center justify-center pt-10 pb-3">
          <div className="w-full rounded-[20px] border-2 border-[#3F292B] bg-[#FFF9E8] text-[#3F292B] p-4 shadow-[3px_3px_0_#3F292B]">
            <p
              style={{ fontFamily: mainFontCss }}
              className={`text-center font-bold leading-snug ${textSizeClass}`}
            >
              {text}
            </p>
          </div>
        </div>
        <span className="relative font-mono-label text-[0.6875rem] text-center text-[#3F292B]/75">
          {author ? `— ${author}` : 'unprocrastinate'}
        </span>
      </div>
    );
  }

  // 'notebook-liner'
  return (
    <div
      ref={cardRef}
      className={`relative overflow-hidden rounded-[22px] border-2 border-[#3F292B] bg-[#FFFDF7] p-5 pl-10 flex flex-col justify-between text-[#3F292B] ${minHeightClass} ${className}`}
      style={{
        backgroundImage:
          'repeating-linear-gradient(to bottom, transparent 0 26px, rgba(120, 162, 210, 0.38) 26px 27px)',
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-7 w-0.5 bg-[#F4A2D0]"
      />
      <div className="relative flex-1 flex items-center py-4">
        <p
          style={{ fontFamily: mainFontCss }}
          className={`font-bold leading-relaxed ${textSizeClass}`}
        >
          <span className="decoration-[#FEFFAF] decoration-[6px] underline underline-offset-4">
            {text}
          </span>
        </p>
      </div>
      <span className="relative font-mono-label text-[0.6875rem] text-[#3F292B]/75">
        {author ? `— ${author}` : 'unprocrastinate'}
      </span>
    </div>
  );
};
