import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  wordmarkColor?: string;
  showWordmark?: boolean;
}

export const LogoIcon: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <rect x="14" y="16" width="92" height="92" rx="32" fill="#3F292B" />
    <rect
      x="8"
      y="10"
      width="92"
      height="92"
      rx="32"
      fill="#CDBDFF"
      stroke="#3F292B"
      strokeWidth="5"
    />
    <path
      d="M29 34 V60 Q29 82 49 82 Q67 82 81 30"
      fill="none"
      stroke="#3F292B"
      strokeWidth="13"
      strokeLinecap="round"
    />
  </svg>
);

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  wordmarkColor = '#3F292B',
  showWordmark = true,
}) => {
  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-11 h-11',
  };
  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <LogoIcon className={iconSizes[size]} />
      {showWordmark && (
        <span
          className={`font-display font-extrabold tracking-[-0.04em] lowercase whitespace-nowrap ${textSizes[size]}`}
          style={{ color: wordmarkColor }}
        >
          unprocrastinate
        </span>
      )}
    </div>
  );
};
