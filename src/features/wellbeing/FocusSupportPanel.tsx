import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type {
  FocusReward,
  FocusSupportConfig,
  QuickCaptureItem,
  TaskItem,
} from '../../types';

interface FocusSupportPanelProps {
  focusEnabled: boolean;
  supportToggleActive: boolean;
  config: FocusSupportConfig;
  rewards: FocusReward[];
  captures: QuickCaptureItem[];
  onSaveConfig: (patch: Partial<Omit<FocusSupportConfig, 'updatedAt'>>) => Promise<void>;
  onAddReward: (title: string, emoji: string) => Promise<void>;
  onDeleteReward: (id: string) => Promise<void>;
  onOpenQuickCapture: () => void;
  onMoveCaptureToTask: (capture: QuickCaptureItem) => Promise<void>;
  onMoveCaptureToNote: (capture: QuickCaptureItem) => Promise<void>;
  onDeleteCapture: (id: string) => Promise<void>;
  onOpenNowHome: () => void;
  openTasks: TaskItem[];
  onOpenTinyStarter: (task: TaskItem) => void;
}

const REWARD_EMOJIS = ['🎁', '☕', '🎵', '🚶', '🍫', '📺', '🪴'];

export const FocusSupportPanel: React.FC<FocusSupportPanelProps> = ({
  focusEnabled,
  supportToggleActive,
  config,
  rewards,
  captures,
  onSaveConfig,
  onAddReward,
  onDeleteReward,
  onOpenQuickCapture,
  onMoveCaptureToTask,
  onMoveCaptureToNote,
  onDeleteCapture,
  onOpenNowHome,
  openTasks,
  onOpenTinyStarter,
}) => {
  const [rewardText, setRewardText] = useState('');
  const [rewardEmoji, setRewardEmoji] = useState('🎁');
  const [addingReward, setAddingReward] = useState(false);

  if (!focusEnabled) {
    return (
      <section className="neo-card bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="target" size={24} />
            <span>focus support</span>
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium">
            Now/Next focus view, shrinking visual timer, 2-minute tiny starter, AI task breakdown,
            body doubling, 90m hyperfocus nudge, transition warnings, reward menu, and quick capture.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSaveConfig({ manualEnabled: true })}
          className="neo-btn bg-[#CDBDFF] text-[#3F292B] font-extrabold text-[0.9375rem] px-4 py-2.5 shrink-0 cursor-pointer"
        >
          turn on focus support
        </button>
      </section>
    );
  }

  const handleAddReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewardText.trim()) return;
    setAddingReward(true);
    try {
      await onAddReward(rewardText, rewardEmoji);
      setRewardText('');
    } finally {
      setAddingReward(false);
    }
  };

  return (
    <section className="neo-card bg-white p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="target" size={24} />
            <span>focus support</span>
          </h2>
          <p className="text-[0.875rem] text-[#3F292B]/75 font-medium mt-0.5">
            gentle structure without overwhelm. private to your account.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenQuickCapture}
            className="min-h-[42px] px-3.5 rounded-[12px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] font-bold text-[0.875rem] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Emoji name="lightning" size={16} />
            <span>quick capture ({captures.length})</span>
          </button>
          {!supportToggleActive && (
            <button
              type="button"
              onClick={() => void onSaveConfig({ manualEnabled: false })}
              className="rounded-[12px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-bold text-[0.8125rem] px-3 py-2 min-h-[42px] cursor-pointer"
            >
              hide tool
            </button>
          )}
        </div>
      </div>

      {/* Mode & Gentle Alerts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          aria-pressed={config.nowNextOnly}
          onClick={() => void onSaveConfig({ nowNextOnly: !config.nowNextOnly })}
          className={`text-left rounded-[16px] border-2 border-[#3F292B] p-4 space-y-1 cursor-pointer transition-colors ${
            config.nowNextOnly ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B]' : 'bg-[#FFFDD0]/50'
          }`}
        >
          <p className="font-extrabold text-[0.9375rem] text-[#3F292B]">
            Now / Next home view {config.nowNextOnly ? '· ON' : '· OFF'}
          </p>
          <p className="text-[0.8125rem] text-[#3F292B]/75 font-medium">
            show only ONE current task + next one on Home; rest behind “show all”.
          </p>
        </button>

        <button
          type="button"
          aria-pressed={config.hyperfocusAlertEnabled}
          onClick={() =>
            void onSaveConfig({ hyperfocusAlertEnabled: !config.hyperfocusAlertEnabled })
          }
          className={`text-left rounded-[16px] border-2 border-[#3F292B] p-4 space-y-1 cursor-pointer transition-colors ${
            config.hyperfocusAlertEnabled
              ? 'bg-[#E7F6E7] shadow-[3px_3px_0_#3F292B]'
              : 'bg-[#FFFDD0]/50'
          }`}
        >
          <p className="font-extrabold text-[0.9375rem] text-[#3F292B]">
            90m hyperfocus nudge {config.hyperfocusAlertEnabled ? '· ON' : '· OFF'}
          </p>
          <p className="text-[0.8125rem] text-[#3F292B]/75 font-medium">
            gentle “drink water &amp; stretch” check-in after 90 min continuous focus.
          </p>
        </button>

        <button
          type="button"
          aria-pressed={config.transitionWarningEnabled}
          onClick={() =>
            void onSaveConfig({ transitionWarningEnabled: !config.transitionWarningEnabled })
          }
          className={`text-left rounded-[16px] border-2 border-[#3F292B] p-4 space-y-1 cursor-pointer transition-colors ${
            config.transitionWarningEnabled
              ? 'bg-[#EDE7FF] shadow-[3px_3px_0_#3F292B]'
              : 'bg-[#FFFDD0]/50'
          }`}
        >
          <p className="font-extrabold text-[0.9375rem] text-[#3F292B]">
            10m transition warning {config.transitionWarningEnabled ? '· ON' : '· OFF'}
          </p>
          <p className="text-[0.8125rem] text-[#3F292B]/75 font-medium">
            gentle “start wrapping up” reminder 10 min before a class or event.
          </p>
        </button>
      </div>

      {/* Tiny 2-minute Starter Launch */}
      {openTasks.length > 0 && (
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0]/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-extrabold text-[0.9375rem] text-[#3F292B]">
              hard to start “{openTasks[0].title}”?
            </p>
            <p className="text-[0.8125rem] text-[#3F292B]/75 font-medium">
              launch a 2-minute tiny first step or jump to Focus Home.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenTinyStarter(openTasks[0])}
              className="neo-btn bg-[#004F49] text-[#FFFDD0] px-4 py-2 font-bold text-[0.875rem] cursor-pointer"
            >
              2-min starter
            </button>
            <button
              type="button"
              onClick={onOpenNowHome}
              className="min-h-[40px] px-3.5 rounded-[12px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-bold text-[0.875rem] cursor-pointer"
            >
              open home →
            </button>
          </div>
        </div>
      )}

      {/* Reward Menu + Quick Capture Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Personal Reward Menu */}
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0]/55 p-4 space-y-3">
          <div>
            <p className="font-extrabold text-[1rem] text-[#3F292B] inline-flex items-center gap-1.5">
              <Emoji name="gift" size={18} />
              <span>your reward menu</span>
            </p>
            <p className="text-[0.8125rem] text-[#3F292B]/75 font-medium">
              add small rewards you enjoy — offered when you finish a tough task or focus session.
            </p>
          </div>

          <form onSubmit={handleAddReward} className="flex flex-wrap gap-2">
            <select
              aria-label="reward emoji"
              value={rewardEmoji}
              onChange={(e) => setRewardEmoji(e.target.value)}
              className="neo-input h-11 px-2 bg-white text-[1.125rem]"
            >
              {REWARD_EMOJIS.map((em) => (
                <option key={em} value={em}>
                  {em}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={rewardText}
              onChange={(e) => setRewardText(e.target.value)}
              placeholder="e.g. iced coffee, 15m guitar, stretch..."
              maxLength={120}
              className="neo-input flex-1 min-w-[160px] h-11 px-3 bg-white text-[0.875rem] font-semibold"
            />
            <button
              type="submit"
              disabled={addingReward || !rewardText.trim()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 font-bold text-[0.875rem] cursor-pointer disabled:opacity-50"
            >
              add
            </button>
          </form>

          {rewards.length === 0 ? (
            <p className="text-[0.8125rem] font-medium text-[#3F292B]/70 py-1">
              no custom rewards saved yet — add 2–3 small things you genuinely look forward to.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {rewards.map((r) => (
                <li
                  key={r.id}
                  className="rounded-[12px] border-2 border-[#3F292B] bg-white px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="font-bold text-[0.875rem] text-[#3F292B] inline-flex items-center gap-2 min-w-0 truncate">
                    <span>{r.emoji}</span>
                    <span className="truncate">{r.title}</span>
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {r.timesUsed > 0 && (
                      <span className="font-mono-label text-[0.75rem] text-[#3F292B]/65">
                        used {r.timesUsed}×
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDeleteReward(r.id)}
                      aria-label={`delete reward ${r.title}`}
                      className="p-1.5 rounded-lg hover:bg-[#FFBDC5] text-[#670626] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Quick Capture Sort */}
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0]/55 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-extrabold text-[1rem] text-[#3F292B] inline-flex items-center gap-1.5">
                <Emoji name="lightning" size={18} />
                <span>quick capture inbox</span>
              </p>
              <p className="text-[0.8125rem] text-[#3F292B]/75 font-medium">
                press <kbd className="px-1.5 py-0.5 rounded border border-[#3F292B] bg-white font-mono-label">N</kbd> anywhere to park thoughts.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenQuickCapture}
              className="min-h-[38px] px-3 rounded-[10px] border-2 border-[#3F292B] bg-white font-bold text-[0.8125rem] cursor-pointer"
            >
              + capture
            </button>
          </div>

          {captures.length === 0 ? (
            <p className="text-[0.8125rem] font-medium text-[#3F292B]/70 py-1">
              nothing parked right now.
            </p>
          ) : (
            <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {captures.slice(0, 6).map((c) => (
                <li
                  key={c.id}
                  className="rounded-[12px] border-2 border-[#3F292B] bg-white p-2.5 space-y-2"
                >
                  <p className="text-[0.875rem] font-bold text-[#3F292B] break-words">{c.text}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => void onMoveCaptureToTask(c)}
                      className="px-2.5 py-1 rounded-[8px] border border-[#3F292B] bg-[#CDBDFF] text-[0.75rem] font-bold cursor-pointer"
                    >
                      → task
                    </button>
                    <button
                      type="button"
                      onClick={() => void onMoveCaptureToNote(c)}
                      className="px-2.5 py-1 rounded-[8px] border border-[#3F292B] bg-[#FEFFAF] text-[0.75rem] font-bold cursor-pointer"
                    >
                      → note
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteCapture(c.id)}
                      className="px-2 py-1 rounded-[8px] border border-[#3F292B] bg-white text-[#670626] text-[0.75rem] font-bold cursor-pointer ml-auto"
                    >
                      drop
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};
