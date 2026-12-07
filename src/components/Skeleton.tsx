import React from 'react';

interface SkeletonCardProps {
  lines?: number;
  heightClass?: string;
  className?: string;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({
  lines = 3,
  heightClass,
  className = '',
}) => {
  if (heightClass) {
    return (
      <div
        aria-hidden="true"
        className={`rounded-[24px] border-2 border-[#3F292B]/25 bg-white/75 animate-pulse ${heightClass} ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`rounded-[24px] border-2 border-[#3F292B]/25 bg-white/80 p-5 space-y-3 animate-pulse ${className}`}
    >
      <div className="h-4 w-1/3 rounded-full bg-[#3F292B]/15" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={`h-3.5 rounded-full bg-[#3F292B]/10 ${
            idx === lines - 1 ? 'w-2/3' : 'w-full'
          }`}
        />
      ))}
    </div>
  );
};
