import React, { useState } from 'react';
import { GitBranch, List, Loader2, Sparkles, Type as TypeIcon, X } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import type { SimplifyFormat, SimplifyResponse } from '../types';
import { ReadAloudButton } from './ReadAloudButton';

interface SimplifySectionProps {
  sourceText: string;
  contextLabel?: string;
  defaultRate?: number;
  className?: string;
  compact?: boolean;
}

const FORMAT_OPTIONS: Array<{
  id: SimplifyFormat;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'sentences', label: 'plain sentences', icon: <TypeIcon className="w-3.5 h-3.5" /> },
  { id: 'bullets', label: 'bullet points', icon: <List className="w-3.5 h-3.5" /> },
  { id: 'mindmap', label: 'mind map', icon: <GitBranch className="w-3.5 h-3.5" /> },
];

export const SimplifyButtonPanel: React.FC<SimplifySectionProps> = ({
  sourceText,
  contextLabel,
  defaultRate = 1,
  className = '',
  compact = false,
}) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SimplifyFormat | 'original'>('sentences');
  const [cache, setCache] = useState<Partial<Record<SimplifyFormat, SimplifyResponse>>>({});
  const [loadingFormat, setLoadingFormat] = useState<SimplifyFormat | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!sourceText.trim()) return null;

  const fetchFormat = async (format: SimplifyFormat) => {
    if (!user) return;
    setActiveTab(format);
    setOpen(true);
    if (cache[format]) return;

    setLoadingFormat(format);
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/wellbeing/simplify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: sourceText.slice(0, 12000),
          format,
          contextLabel,
        }),
      });
      const json = (await res.json()) as SimplifyResponse & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Could not simplify this text right now.');
      }
      setCache((prev) => ({ ...prev, [format]: json }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not simplify right now.');
    } finally {
      setLoadingFormat(null);
    }
  };

  const activeData = activeTab !== 'original' ? cache[activeTab] : undefined;
  const speakableSimplified =
    activeData?.format === 'sentences'
      ? (activeData.plainSentences ?? []).join(' ')
      : activeData?.format === 'bullets'
        ? (activeData.bullets ?? []).join('. ')
        : activeData?.mindmap
          ? `${activeData.mindmap.root}. ${activeData.mindmap.branches
              .map((b) => `${b.label}: ${b.items.join(', ')}`)
              .join('. ')}`
          : sourceText;

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => {
          if (open) {
            setOpen(false);
          } else if (cache.sentences) {
            setActiveTab('sentences');
            setOpen(true);
          } else {
            void fetchFormat('sentences');
          }
        }}
        className={`inline-flex items-center gap-1.5 rounded-[10px] border-2 border-[#3F292B] font-extrabold cursor-pointer transition-colors ${
          open
            ? 'bg-[#CDBDFF] text-[#3F292B]'
            : 'bg-[#EDE7FF] hover:bg-[#CDBDFF] text-[#3F292B]'
        } ${compact ? 'min-h-[34px] px-2.5 text-[0.75rem]' : 'min-h-[40px] px-3 py-1.5 text-[0.8125rem]'}`}
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>{open ? 'hide simplified' : 'simplify this'}</span>
      </button>

      {open && (
        <div className="mt-2.5 rounded-[16px] border-2 border-[#3F292B] bg-[#FFFDD0] p-3.5 shadow-[3px_3px_0_#3F292B] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void fetchFormat(opt.id)}
                  className={`inline-flex items-center gap-1 rounded-[10px] border-2 border-[#3F292B] px-2.5 py-1 min-h-[34px] text-[0.75rem] font-extrabold cursor-pointer ${
                    activeTab === opt.id ? 'bg-[#004F49] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveTab('original')}
                className={`inline-flex items-center gap-1 rounded-[10px] border-2 border-[#3F292B] px-2.5 py-1 min-h-[34px] text-[0.75rem] font-extrabold cursor-pointer ${
                  activeTab === 'original' ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                }`}
              >
                original
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {speakableSimplified && (
                <ReadAloudButton
                  id={`simplify-${contextLabel ?? 'item'}-${activeTab}`}
                  text={speakableSimplified}
                  defaultRate={defaultRate}
                  compact
                />
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="close simplified view"
                className="w-8 h-8 rounded-[10px] border-2 border-[#3F292B] bg-white text-[#3F292B] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loadingFormat && activeTab === loadingFormat ? (
            <div className="flex items-center gap-2 py-3 text-[0.875rem] font-bold text-[#3F292B]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>making it easier to read…</span>
            </div>
          ) : error && activeTab !== 'original' && !activeData ? (
            <div className="rounded-[12px] border-2 border-[#3F292B] bg-[#FFBDC5] px-3 py-2 text-[0.8125rem] font-bold text-[#3F292B]">
              {error}
            </div>
          ) : activeTab === 'original' ? (
            <div className="rounded-[12px] border-2 border-[#3F292B] bg-white p-3 text-[0.875rem] text-[#3F292B] whitespace-pre-wrap leading-relaxed">
              {sourceText}
            </div>
          ) : activeData ? (
            <div className="space-y-2">
              <p className="font-mono-label text-[0.8125rem] font-bold text-[#670626]">
                {activeData.title}
              </p>

              {activeTab === 'sentences' && (
                <div className="space-y-2">
                  {(activeData.plainSentences ?? []).map((sentence, idx) => (
                    <p
                      key={idx}
                      className="rounded-[12px] border border-[#3F292B]/30 bg-white px-3 py-2 text-[0.9375rem] font-medium text-[#3F292B] leading-relaxed"
                    >
                      {sentence}
                    </p>
                  ))}
                </div>
              )}

              {activeTab === 'bullets' && (
                <ul className="space-y-1.5 bg-white rounded-[12px] border border-[#3F292B]/30 p-3 list-disc pl-6 text-[0.9375rem] font-medium text-[#3F292B]">
                  {(activeData.bullets ?? []).map((b, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {b}
                    </li>
                  ))}
                </ul>
              )}

              {activeTab === 'mindmap' && activeData.mindmap && (
                <div className="space-y-2.5">
                  <div className="inline-block rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] px-3.5 py-2 font-display text-[0.9375rem] font-bold text-[#3F292B]">
                    {activeData.mindmap.root}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-2 border-l-2 border-[#3F292B]">
                    {activeData.mindmap.branches.map((branch, idx) => (
                      <div
                        key={idx}
                        className="rounded-[12px] border-2 border-[#3F292B] bg-white p-2.5 space-y-1"
                      >
                        <p className="font-extrabold text-[0.8125rem] text-[#004F49]">
                          → {branch.label}
                        </p>
                        <ul className="space-y-0.5 text-[0.8125rem] font-medium text-[#3F292B] pl-3 list-disc">
                          {branch.items.map((item, j) => (
                            <li key={j}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
