import React from 'react';
import { Emoji } from '../../components/Emoji';
import { DESKTOP_NAV_ITEMS, type NavSection } from '../../types';

interface ComingSoonViewProps {
  section: NavSection;
  onBackHome: () => void;
}

export const ComingSoonView: React.FC<ComingSoonViewProps> = ({ section, onBackHome }) => {
  const item = DESKTOP_NAV_ITEMS.find((i) => i.id === section);

  return (
    <div className="min-h-[65vh] flex items-center justify-center pb-32 md:pb-10">
      <div className="neo-card max-w-md w-full p-6 sm:p-8 text-center space-y-5">
        <div className="w-28 h-28 mx-auto rounded-[24px] border-2 border-[#3F292B] bg-[#CDBDFF] shadow-[4px_4px_0_#3F292B] flex items-center justify-center">
          <Emoji emoji={item?.emoji ?? '📜'} size={80} />
        </div>

        <span className="neo-pill inline-block bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1">
          coming soon
        </span>

        <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-bold text-[#3F292B] leading-tight">
          {item?.label.toLowerCase() ?? section}
        </h1>

        <p className="text-[1rem] text-[#3F292B]/80 font-medium leading-relaxed">
          {item?.tagline ?? 'this space is currently being built.'} check back soon—your
          workspace is ready and your to-dos are synced live.
        </p>

        <button
          type="button"
          onClick={onBackHome}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-6 py-3 text-[1rem] font-bold cursor-pointer w-full inline-flex items-center justify-center gap-2"
        >
          <Emoji name="house" size={20} />
          <span>back to home</span>
        </button>
      </div>
    </div>
  );
};
