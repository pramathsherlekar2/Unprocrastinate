import React from 'react';
import { Emoji, type EmojiName } from './Emoji';

interface EmptyStateProps {
  emoji?: EmojiName;
  emojiChar?: string;
  emojiSize?: number;
  title: string;
  description?: string;
  subtitle?: string;
  ctaLabel?: string;
  onCta?: () => void;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  className?: string;
  compact?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  emoji = 'sparkles',
  emojiChar,
  emojiSize = 64,
  title,
  description,
  subtitle,
  ctaLabel,
  onCta,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  className = '',
  compact = false,
}) => {
  const resolvedDesc = description ?? subtitle;
  const resolvedCta = ctaLabel ?? actionLabel;
  const resolvedOnCta = onCta ?? onAction;

  return (
    <div
      className={`rounded-[24px] border-2 border-dashed border-[#3F292B]/40 bg-[#FFFDD0]/80 text-center flex flex-col items-center justify-center ${
        compact ? 'p-5 gap-2.5' : 'p-7 sm:p-8 gap-3.5'
      } ${className}`}
    >
      <div className="select-none">
        <Emoji name={emojiChar ? undefined : emoji} emoji={emojiChar} size={emojiSize} />
      </div>
      <div className="space-y-1 max-w-md">
        <p className="font-display text-[1.0625rem] sm:text-[1.125rem] font-bold text-[#3F292B] leading-snug">
          {title}
        </p>
        {resolvedDesc && (
          <p className="text-[0.875rem] sm:text-[1rem] text-[#3F292B]/75 font-medium leading-relaxed">
            {resolvedDesc}
          </p>
        )}
      </div>
      {((resolvedCta && resolvedOnCta) || (secondaryLabel && onSecondary)) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
          {resolvedCta && resolvedOnCta && (
            <button
              type="button"
              onClick={resolvedOnCta}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.875rem] sm:text-[1rem] font-bold cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {resolvedCta}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="neo-btn bg-white text-[#3F292B] px-5 py-2.5 text-[0.875rem] sm:text-[1rem] font-bold cursor-pointer inline-flex items-center justify-center gap-2 hover:bg-[#FEFFAF]"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
