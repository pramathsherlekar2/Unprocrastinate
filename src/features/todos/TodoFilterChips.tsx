import React from 'react';
import type { Quadrant } from '../../types';

export type TaskFilter = 'all' | Quadrant;

interface TodoFilterChipsProps {
  value: TaskFilter;
  onChange: (next: TaskFilter) => void;
  horizontal?: boolean;
}

const FILTERS: { id: TaskFilter; label: string }[] = [
  { id: 'all', label: '🗂️ all' },
  { id: 'q1', label: '🚨 urgent + important' },
  { id: 'q2', label: '🎯 important, not urgent' },
  { id: 'q3', label: '⚡ urgent, not important' },
  { id: 'q4', label: '🧊 neither' },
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
          : 'flex flex-col items-start gap-1.5'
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
            className={`neo-pill whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              horizontal ? 'px-3.5 py-2 min-h-[38px]' : 'px-3 py-1.5 min-h-[30px]'
            } ${
              active
                ? 'bg-[#3F292B] text-[#FFFDD0]'
                : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
            }`}
          >
            {f.label}
          </button>
        );
      })}
    </div>
  );
};
