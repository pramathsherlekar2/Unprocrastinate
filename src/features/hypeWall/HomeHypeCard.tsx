import React, { useEffect } from 'react';
import { Download, Shuffle } from 'lucide-react';
import { ensureFontsLoaded } from '../../lib/fontLoader';
import { TASK_FONTS } from '../../types';
import { Emoji } from '../../components/Emoji';
import { SkeletonCard } from '../../components/Skeleton';
import { downloadHypeStoryImage, type ContextQuotePick } from './hypePacks';

interface HomeHypeCardProps {
  pick: ContextQuotePick;
  loading: boolean;
  onShuffle: () => void;
  onOpenHypeWall: () => void;
}

export const HomeHypeCard: React.FC<HomeHypeCardProps> = ({
  pick,
  loading,
  onShuffle,
  onOpenHypeWall,
}) => {
  const quote = pick.quote;
  useEffect(() => {
    if (quote?.font) ensureFontsLoaded([quote.font]);
  }, [quote?.font]);
  const fontCss =
    quote && quote.font !== 'Bricolage Grotesque'
      ? TASK_FONTS.find((f) => f.id === quote.font)?.cssFamily || "'Caveat', cursive"
      : "'Caveat', cursive";

  return (
    <section
      aria-label="hype wall highlight"
      className="neo-card p-5 sm:p-6 space-y-3.5"
      style={{
        backgroundColor: quote?.bgHex || '#670626',
        color: quote?.textColor || '#FFFDD0',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenHypeWall}
          className="font-mono-label text-[0.875rem] font-bold inline-flex items-center gap-1.5 opacity-95 hover:underline cursor-pointer"
        >
          <Emoji name="speech" size={18} />
          <span>hype wall</span>
        </button>

        <div className="flex items-center gap-1.5">
          {pick.reasonLabel && (
            <span className="font-mono-label text-[0.8125rem] font-bold px-2.5 py-0.5 rounded-full border border-current/40 bg-white/15 truncate max-w-[180px]">
              {pick.reasonLabel}
            </span>
          )}
          {quote && (
            <button
              type="button"
              onClick={onShuffle}
              aria-label="next quote"
              title="shuffle hype quote"
              className="w-8 h-8 rounded-full border border-current/40 bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <SkeletonCard heightClass="h-20 bg-white/15 border-white/25" />
      ) : quote ? (
        <div className="space-y-3">
          <p
            style={{ fontFamily: fontCss }}
            className="text-[1.75rem] sm:text-[2rem] font-bold leading-snug break-words"
          >
            “{quote.text}”
          </p>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="font-mono-label text-[0.8125rem] opacity-85 truncate">
              {quote.author ? `— ${quote.author}` : 'from your wall'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadHypeStoryImage(quote)}
                title="export 9:16 story PNG"
                className="font-mono-label text-[0.8125rem] font-bold px-3 py-1 rounded-full border border-current/45 bg-white/15 hover:bg-white/25 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>story</span>
              </button>
              <button
                type="button"
                onClick={onOpenHypeWall}
                className="font-mono-label text-[0.8125rem] font-bold px-3 py-1 rounded-full border border-current/45 bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                wall →
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[0.9375rem] font-bold leading-snug opacity-95 flex items-center gap-2">
            <Emoji name="sparkles" size={18} />
            <span>no hype quotes pinned yet — write your own or pick a quote pack</span>
          </p>
          <button
            type="button"
            onClick={onOpenHypeWall}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-4 py-1.5 text-[0.8125rem] cursor-pointer hover:bg-[#CDBDFF]"
          >
            open hype wall →
          </button>
        </div>
      )}
    </section>
  );
};
