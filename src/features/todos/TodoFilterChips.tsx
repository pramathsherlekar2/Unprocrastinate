import React from 'react';
import { Emoji, type EmojiName } from '../../components/Emoji';
import type { Quadrant } from '../../types';

export type TaskFilter = 'all' | Quadrant;

interface TodoFilterChipsProps {
  value: TaskFilter;
  onChange: (next: TaskFilter) => void;
  horizontal?: boolean;
}

const FILTERS: { id: TaskFilter; emoji: EmojiName; label: string }[] = [
  { id: 'all', emoji: 'dividers', label: 'all' },
  { id: 'q1', emoji: 'siren', label: 'urgent + important' },
  { id: 'q2', emoji: 'target', label: 'important, not urgent' },
  { id: 'q3', emoji: 'lightning', label: 'urgent, not important' },
  { id: 'q4', emoji: 'ice', label: 'neither' },
];

export const TodoFilterChips: React.FC<TodoFilterChipsProps> = ({
  value,
  onChange,
  horizontal = false,
}) => {
  return (
    <div
      className={
        horizontal
          ? 'flex items-center gap-2 overflow-x-auto pb-2 -mx-1 px-1'
          : 'flex flex-col items-start gap-2'
      }
      role="group"
      aria-label="filter tasks by quadrant"
    >
      {FILTERS.map((f) => {
        const active = value === f.id;
        return (
          <button
            key={f.id}
            type="button"
            onClick={() => onChange(f.id)}
            aria-pressed={active}
            className={`neo-pill inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              horizontal ? 'px-3.5 py-2 min-h-[40px]' : 'px-3 py-1.5 min-h-[34px]'
            } ${
              active
                ? 'bg-[#3F292B] text-[#FFFDD0]'
                : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
            }`}
          >
            <Emoji name={f.emoji} size={18} />
            <span>{f.label}</span>
          </button>
        );
      })}
    </div>
  );
};
