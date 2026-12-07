import React from 'react';
import { DESKTOP_NAV_ITEMS, type NavSection } from '../../types';

interface ComingSoonViewProps {
  section: NavSection;
  onBackHome: () => void;
}

export const ComingSoonView: React.FC<ComingSoonViewProps> = ({ section, onBackHome }) => {
  const item = DESKTOP_NAV_ITEMS.find((i) => i.id === section);

  return (
    <div className="min-h-[65vh] flex items-center justify-center pb-24 md:pb-8">
      <div className="neo-card max-w-md w-full p-7 sm:p-9 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl border-[2.5px] border-[#3F292B] bg-[#CDBDFF] shadow-[4px_4px_0_#3F292B] flex items-center justify-center text-3xl">
          {item?.emoji ?? '✨'}
        </div>

        <span className="neo-pill inline-block bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1">
          coming soon
        </span>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#3F292B]">
          {item?.label.toLowerCase() ?? section}
        </h1>

        <p className="text-sm text-[#3F292B]/80 font-semibold leading-relaxed">
          {item?.tagline ?? 'this space is currently being built.'} check back soon—your
          workspace is ready and your to-dos are synced live.
        </p>

        <button
          type="button"
          onClick={onBackHome}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-6 py-3 text-sm font-extrabold cursor-pointer w-full"
        >
          🏠 back to home
        </button>
      </div>
    </div>
  );
};
