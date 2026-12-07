import React from 'react';
import { Download, Shuffle } from 'lucide-react';
import { TASK_FONTS } from '../../types';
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
  const fontCss = quote
    ? TASK_FONTS.find((f) => f.id === quote.font)?.cssFamily ||
      "'Playfair Display', serif"
    : "'Playfair Display', serif";

  return (
    <section
      aria-label="hype wall highlight"
      className="rounded-[24px] border-[3px] border-[#3F292B] shadow-[5px_5px_0_#3F292B] p-5 space-y-3"
      style={{
        backgroundColor: quote?.bgHex || '#670626',
        color: quote?.textColor || '#FFFDD0',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenHypeWall}
          className="font-mono-label text-[11px] font-bold inline-flex items-center gap-1.5 opacity-90 hover:underline cursor-pointer"
        >
          <span>💬</span>
          <span>hype wall</span>
        </button>

        <div className="flex items-center gap-1.5">
          {pick.reasonLabel && (
            <span className="font-mono-label text-[10px] font-bold px-2 py-0.5 rounded-full border border-current/40 bg-white/15 truncate max-w-[160px]">
              {pick.reasonLabel}
            </span>
          )}
          {quote && (
            <button
              type="button"
              onClick={onShuffle}
              aria-label="next quote"
              title="shuffle hype quote"
              className="w-7 h-7 rounded-full border border-current/40 bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="h-14 rounded-xl bg-white/15 animate-pulse" />
      ) : quote ? (
        <div className="space-y-2.5">
          <p
            style={{ fontFamily: fontCss }}
            className="text-xl sm:text-[22px] font-extrabold leading-snug break-words"
          >
            {quote.text}
          </p>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="font-mono-label text-[10px] opacity-80 truncate">
              {quote.author ? `— ${quote.author}` : 'from your wall'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => downloadHypeStoryImage(quote)}
                title="export 9:16 story PNG"
                className="font-mono-label text-[10px] font-bold px-2.5 py-1 rounded-full border border-current/45 bg-white/15 hover:bg-white/25 inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>story</span>
              </button>
              <button
                type="button"
                onClick={onOpenHypeWall}
                className="font-mono-label text-[10px] font-bold px-2.5 py-1 rounded-full border border-current/45 bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                wall →
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className="text-sm font-bold leading-snug opacity-95">
            no hype quotes pinned yet ✨ write your own or pick a quote pack
          </p>
          <button
            type="button"
            onClick={onOpenHypeWall}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 cursor-pointer hover:bg-[#CDBDFF]"
          >
            open hype wall →
          </button>
        </div>
      )}
    </section>
  );
};
