import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { QuickCaptureItem } from '../../types';

interface QuickCaptureDrawerProps {
  open: boolean;
  captures: QuickCaptureItem[];
  onClose: () => void;
  onAddCapture: (text: string) => Promise<void>;
  onDeleteCapture: (id: string) => Promise<void>;
  onMoveToTask: (capture: QuickCaptureItem) => Promise<void>;
  onMoveToNote: (capture: QuickCaptureItem) => Promise<void>;
}

export const QuickCaptureDrawer: React.FC<QuickCaptureDrawerProps> = ({
  open,
  captures,
  onClose,
  onAddCapture,
  onDeleteCapture,
  onMoveToTask,
  onMoveToNote,
}) => {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    try {
      await onAddCapture(text);
      setText('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="quick capture thought inbox"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="neo-card bg-[#FFFDD0] text-[#3F292B] w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
              <Emoji name="lightning" size={16} />
              <span>quick capture · press N anytime</span>
            </span>
            <h2 className="font-display text-[1.25rem] font-extrabold mt-2">
              park a thought without breaking focus
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close quick capture"
            className="min-w-[44px] min-h-[44px] rounded-[12px] border-2 border-[#3F292B] bg-white font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="write anything on your mind and sort later..."
            maxLength={300}
            autoFocus
            className="neo-input flex-1 min-h-[46px] px-3.5 bg-white text-[0.9375rem] font-semibold text-[#3F292B]"
          />
          <button
            type="submit"
            disabled={saving || !text.trim()}
            className="neo-btn bg-[#004F49] text-[#FFFDD0] px-4 py-2 font-extrabold text-[0.9375rem] cursor-pointer disabled:opacity-50"
          >
            park it
          </button>
        </form>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80">
              waiting to sort ({captures.length})
            </span>
          </div>

          {captures.length === 0 ? (
            <p className="rounded-[16px] border-2 border-dashed border-[#3F292B]/40 bg-white/70 p-4 text-center text-[0.875rem] font-medium text-[#3F292B]/75">
              inbox clear — hit N from anywhere (when not typing) to capture a distracting thought or idea.
            </p>
          ) : (
            <ul className="space-y-2">
              {captures.map((item) => (
                <li
                  key={item.id}
                  className="rounded-[16px] border-2 border-[#3F292B] bg-white p-3.5 space-y-2.5"
                >
                  <p className="text-[0.9375rem] font-bold text-[#3F292B] break-words">
                    {item.text}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void onMoveToTask(item)}
                      className="min-h-[36px] px-3 rounded-[10px] border-2 border-[#3F292B] bg-[#CDBDFF] text-[#3F292B] font-bold text-[0.8125rem] cursor-pointer"
                    >
                      → make task
                    </button>
                    <button
                      type="button"
                      onClick={() => void onMoveToNote(item)}
                      className="min-h-[36px] px-3 rounded-[10px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] font-bold text-[0.8125rem] cursor-pointer"
                    >
                      → save note
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteCapture(item.id)}
                      aria-label="delete captured thought"
                      className="min-h-[36px] px-2.5 rounded-[10px] border-2 border-[#3F292B] bg-white hover:bg-[#FFBDC5] text-[#670626] font-bold text-[0.8125rem] inline-flex items-center gap-1 cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>drop</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
