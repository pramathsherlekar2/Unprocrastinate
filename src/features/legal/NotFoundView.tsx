import React from 'react';
import { Emoji } from '../../components/Emoji';
import { Logo } from '../../components/Logo';
import { navigate } from '../../lib/router';

export const NotFoundView: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots text-[#3F292B] flex flex-col items-center justify-center p-6">
      <div className="mb-6">
        <Logo size="md" />
      </div>

      <main className="neo-card max-w-md w-full p-7 sm:p-9 text-center space-y-5 bg-white">
        <div className="w-24 h-24 mx-auto rounded-[24px] border-2 border-[#3F292B] bg-[#CDBDFF] shadow-[4px_4px_0_#3F292B] flex items-center justify-center">
          <Emoji name="eyes" size={56} />
        </div>

        <span className="neo-pill inline-block bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1">
          404 · wrong turn
        </span>

        <h1 className="font-display text-[1.75rem] sm:text-[2.125rem] font-extrabold text-[#3F292B] leading-tight inline-flex items-center justify-center gap-2">
          <span>page not found</span>
          <Emoji name="eyes" size={30} />
        </h1>

        <p className="text-[1rem] text-[#3F292B]/80 font-medium leading-relaxed">
          that link wandered off—let&apos;s get you back to your tasks before procrastination wins.
        </p>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-6 py-3 text-[1rem] font-bold cursor-pointer w-full inline-flex items-center justify-center gap-2"
        >
          <Emoji name="house" size={20} />
          <span>back to Unprocrastinate</span>
        </button>
      </main>
    </div>
  );
};

export default NotFoundView;
