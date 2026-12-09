import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Brain,
  Check,
  History,
  Mic,
  MicOff,
  Paperclip,
  RefreshCw,
  Ruler,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { ReadAloudInlineBlock } from '../../components/ReadAloudButton';
import { SimplifyButtonPanel } from '../../components/SimplifyDrawer';
import { auth } from '../../lib/firebase';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import { WELLBEING_DISCLAIMER, type MemoryCategory, type SidekickMode } from '../../types';
import { useAuth } from '../auth/AuthContext';
import { MarkdownContent } from './MarkdownContent';
import { MemoryModal } from './MemoryModal';
import { sanitizeAndCompressImage, validateAndReadPdf } from '../../lib/fileSecurity';
import {
  INDIAN_HELPLINES,
  SIDEKICK_MODES,
  groupChatsByDate,
} from './sidekickUtils';
import type { PendingAttachment, useSidekick } from './useSidekick';

interface SidekickViewProps {
  sidekick: ReturnType<typeof useSidekick>;
  onToggleMemoryEnabled: (enabled: boolean) => Promise<void>;
  onOpenHelpNow?: () => void;
  campusCounselling?: {
    name: string | null;
    contact: string | null;
    hours: string | null;
  } | null;
  ttsRate?: number;
  readingRuler?: boolean;
  onToggleReadingRuler?: () => void;
}

const MODE_KEYS: SidekickMode[] = ['study', 'career', 'personal', 'code'];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const SidekickView: React.FC<SidekickViewProps> = ({
  sidekick,
  onToggleMemoryEnabled,
  onOpenHelpNow,
  campusCounselling,
  ttsRate = 1,
  readingRuler = false,
  onToggleReadingRuler,
}) => {
  const { profile } = useAuth();
  const [inputText, setInputText] = useState('');
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [highlightMsgId, setHighlightMsgId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);

  const groupedChats = useMemo(
    () => groupChatsByDate(sidekick.chats),
    [sidekick.chats]
  );

  const modeMeta = SIDEKICK_MODES[sidekick.mode];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sidekick.messages.length, sidekick.streamingText, sidekick.sending]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
    const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
    if (!isPdf && !isImage) {
      setAttachError('please upload a JPG, PNG, WEBP, or PDF file (PDF max 650 KB).');
      return;
    }

    try {
      if (isPdf) {
        const pdf = await validateAndReadPdf(file);
        setAttachment({
          name: file.name,
          mimeType: pdf.mimeType,
          kind: 'pdf',
          dataBase64: pdf.base64,
        });
      } else {
        const img = await sanitizeAndCompressImage(file, {
          maxDim: 1800,
          maxDataUrlChars: 3_500_000,
        });
        setAttachment({
          name: file.name,
          mimeType: img.mimeType,
          kind: 'image',
          dataBase64: img.base64,
        });
      }
    } catch (err) {
      setAttachError(
        err instanceof Error ? err.message : 'could not read that file. try another one.'
      );
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (sidekick.sending) return;
    if (!inputText.trim() && !attachment) return;
    const textToSend = inputText;
    const attToSend = attachment;
    setInputText('');
    setAttachment(null);
    setAttachError(null);
    await sidekick.sendMessage({ text: textToSend, attachment: attToSend });
  };

  const toggleVoiceInput = async () => {
    setAttachError(null);
    if (isRecording) {
      speechRecRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    // Prefer native Web Speech API if available for instant live dictation
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRecCtor) {
      try {
        const rec = new SpeechRecCtor();
        rec.lang = 'en-IN';
        rec.interimResults = false;
        rec.continuous = false;
        rec.onresult = (ev) => {
          let spoken = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            if (ev.results[i].isFinal) {
              spoken += `${ev.results[i][0].transcript} `;
            }
          }
          if (spoken.trim()) {
            setInputText((prev) => (prev ? `${prev.trim()} ${spoken.trim()}` : spoken.trim()));
          }
        };
        rec.onerror = () => setIsRecording(false);
        rec.onend = () => setIsRecording(false);
        speechRecRef.current = rec;
        rec.start();
        setIsRecording(true);
        return;
      } catch {
        // Fall through to MediaRecorder + Gemini transcription
      }
    }

    // MediaRecorder -> /api/sidekick/transcribe fallback
    if (!navigator.mediaDevices?.getUserMedia) {
      setAttachError('voice input is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) mediaChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(mediaChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 200) return;
        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const s = typeof reader.result === 'string' ? reader.result : '';
              resolve(s.includes(',') ? s.split(',')[1] : s);
            };
            reader.onerror = () => reject(new Error('read error'));
            reader.readAsDataURL(blob);
          });
          const idToken = await auth.currentUser?.getIdToken();
          const res = await fetch('/api/sidekick/transcribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
            },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
            }),
          });
          const data = (await res.json()) as { text?: string; error?: string };
          if (!res.ok) throw new Error(data.error || 'Voice transcription failed.');
          if (data.text) {
            setInputText((prev) =>
              prev ? `${prev.trim()} ${data.text?.trim()}` : data.text?.trim() || ''
            );
          }
        } catch (err) {
          setAttachError(sanitizeAiErrorMessage(err));
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setAttachError('microphone permission denied — enable mic access to speak.');
    }
  };

  const memoryPreviewText = useMemo(() => {
    if (!sidekick.memoryEnabled) {
      return 'memory is turned off · click below to manage';
    }
    if (sidekick.memories.length === 0) {
      return 'no saved facts yet — chat naturally or add your branch, year & goals.';
    }
    return sidekick.memories
      .slice(0, 3)
      .map((m) => m.fact)
      .join(' · ');
  }, [sidekick.memoryEnabled, sidekick.memories]);

  const renderChatGroup = (label: string, items: typeof sidekick.chats) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1.5">
        <p className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80 px-1">
          {label}
        </p>
        <ul className="space-y-2">
          {items.map((chat) => {
            const active = sidekick.activeChatId === chat.id;
            return (
              <li key={chat.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    sidekick.selectChat(chat.id);
                    setMobileHistoryOpen(false);
                  }}
                  className={`flex-1 min-w-0 text-left px-3 py-2 rounded-[14px] border-2 border-[#3F292B] text-[0.875rem] font-bold transition-colors cursor-pointer flex items-center gap-2 ${
                    active
                      ? 'bg-[#3F292B] text-[#FFFDD0]'
                      : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                  }`}
                >
                  <Emoji emoji={chat.emoji} size={18} />
                  <span className="truncate">{chat.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sidekick.deleteChat(chat.id)}
                  aria-label={`delete chat "${chat.title}"`}
                  title="delete chat"
                  className="opacity-70 md:opacity-0 md:group-hover:opacity-100 w-8 h-8 rounded-[10px] hover:bg-[#FFBDC5] flex items-center justify-center text-[#670626] shrink-0 cursor-pointer transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const renderHistorySidebarContent = () => (
    <div className="flex flex-col h-full justify-between gap-4">
      <div className="space-y-4 min-h-0 flex-1 flex flex-col">
        <button
          type="button"
          onClick={() => {
            sidekick.startNewChat();
            setMobileHistoryOpen(false);
          }}
          className="neo-btn w-full bg-[#CDBDFF] text-[#3F292B] px-4 py-2.5 text-[0.9375rem] font-extrabold flex items-center justify-center gap-2 cursor-pointer hover:bg-[#F4A2D0] shrink-0"
        >
          <Emoji name="sparkles" size={18} />
          <span>new chat</span>
        </button>

        <div className="flex-1 overflow-y-auto space-y-4 pr-0.5 sidebar-scroll">
          {sidekick.chatsLoading ? (
            <div className="space-y-2.5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-11 rounded-[14px] border-2 border-[#3F292B]/25 bg-white/70 animate-pulse"
                />
              ))}
            </div>
          ) : sidekick.chats.length === 0 ? (
            <div className="rounded-[18px] border-2 border-dashed border-[#3F292B]/40 bg-white/70 p-4 text-center space-y-1.5">
              <div className="flex justify-center">
                <Emoji name="speech" size={32} />
              </div>
              <p className="text-[0.875rem] font-extrabold text-[#3F292B]">
                no conversations yet
              </p>
              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">
                ask a doubt, upload notes, or plan your day!
              </p>
            </div>
          ) : (
            <>
              {renderChatGroup('today', groupedChats.today)}
              {renderChatGroup('this week', groupedChats.thisWeek)}
              {renderChatGroup('earlier', groupedChats.earlier)}
              {sidekick.hasMoreChats && (
                <button
                  type="button"
                  onClick={sidekick.loadMoreChats}
                  className="w-full py-2 rounded-[12px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] font-mono-label text-[0.75rem] font-bold text-[#3F292B] cursor-pointer"
                >
                  load older chats
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Sidekick Remembers Dashed Mindaro Card */}
      <div className="rounded-[18px] border-2 border-dashed border-[#3F292B] bg-[#FEFFAF] p-3.5 space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B] inline-flex items-center gap-1.5">
            <Emoji name="brain" size={16} />
            <span>sidekick remembers</span>
          </p>
          <span className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80 tabular-nums">
            {sidekick.memoryEnabled ? `${sidekick.memories.length}` : 'off'}
          </span>
        </div>
        <p className="text-[0.875rem] text-[#3F292B]/85 leading-snug line-clamp-3">
          {memoryPreviewText}
        </p>
        <button
          type="button"
          onClick={() => setMemoryModalOpen(true)}
          className="font-mono-label text-[0.8125rem] font-medium text-[#670626] underline cursor-pointer"
        >
          view or delete memory
        </button>
      </div>
    </div>
  );

  return (
    <div className="pb-28 md:pb-4">
      <div className="flex gap-5 items-stretch h-[calc(100dvh-168px)] md:h-[calc(100dvh-96px)] min-h-[460px]">
        {/* Desktop Left Chat History & Memory Rail */}
        <aside
          aria-label="sidekick conversation history"
          className="hidden md:flex flex-col w-[240px] lg:w-[260px] shrink-0"
        >
          {renderHistorySidebarContent()}
        </aside>

        {/* Right Main Chat Card */}
        <section
          aria-label="sidekick chat"
          className="neo-card flex-1 min-w-0 flex flex-col overflow-hidden bg-[#FFFDD0]"
        >
          {/* Lavender Chat Header */}
          <header className="bg-[#CDBDFF] border-b-2 border-[#3F292B] px-4 sm:px-5 py-3.5 space-y-3 shrink-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-[#3F292B]" />
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-[1.5rem] sm:text-[1.75rem] font-extrabold text-[#3F292B] leading-tight inline-flex items-center gap-2">
                    <span>sidekick</span>
                    <Emoji name="robot" size={26} />
                  </h1>
                  <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 truncate">
                    {modeMeta.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                {onOpenHelpNow && (
                  <button
                    type="button"
                    onClick={onOpenHelpNow}
                    aria-label="open help now"
                    className="neo-pill bg-[#FFBDC5] hover:bg-[#FEFFAF] text-[#3F292B] px-3 py-1.5 min-h-[36px] inline-flex items-center gap-1.5 cursor-pointer font-extrabold"
                  >
                    <Emoji name="sos" size={16} />
                    <span>help now</span>
                  </button>
                )}

                {/* Mobile History & Memory buttons */}
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen(true)}
                  aria-label="chat history"
                  className="md:hidden neo-pill bg-[#FFFDD0] text-[#3F292B] px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>chats</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMemoryModalOpen(true)}
                  aria-label="sidekick memory"
                  className="md:hidden neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Brain className="w-3.5 h-3.5" />
                </button>

                {onToggleReadingRuler && (
                  <button
                    type="button"
                    onClick={onToggleReadingRuler}
                    aria-pressed={readingRuler}
                    title="toggle reading ruler"
                    className={`neo-pill px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer ${
                      readingRuler
                        ? 'bg-[#3F292B] text-[#FFFDD0]'
                        : 'bg-[#FFFDD0] text-[#3F292B]'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {readingRuler ? 'ruler on' : 'ruler'}
                    </span>
                  </button>
                )}

                {/* Voice output toggle */}
                <button
                  type="button"
                  onClick={sidekick.toggleVoiceOutput}
                  aria-label={
                    sidekick.voiceOutputEnabled
                      ? 'turn voice replies off'
                      : 'turn voice replies on'
                  }
                  title="read sidekick replies aloud"
                  className={`neo-pill px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer ${
                    sidekick.voiceOutputEnabled
                      ? 'bg-[#3F292B] text-[#FFFDD0]'
                      : 'bg-[#FFFDD0] text-[#3F292B]'
                  }`}
                >
                  {sidekick.voiceOutputEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {sidekick.voiceOutputEnabled ? 'voice on' : 'voice off'}
                  </span>
                </button>
              </div>
            </div>

            {/* Mode Chips */}
            <div className="flex flex-wrap items-center gap-2">
              {MODE_KEYS.map((mKey) => {
                const m = SIDEKICK_MODES[mKey];
                const active = sidekick.mode === mKey;
                return (
                  <button
                    key={mKey}
                    type="button"
                    onClick={() => void sidekick.changeMode(mKey)}
                    className={`neo-pill px-3.5 py-1.5 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#3F292B] text-[#FFFDD0]'
                        : 'bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    <Emoji emoji={m.emoji} size={16} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </header>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 sidebar-scroll">
            {sidekick.messagesLoading ? (
              <div className="space-y-3">
                <div className="h-14 w-2/3 ml-auto rounded-[18px] bg-[#3F292B]/15 animate-pulse" />
                <div className="h-28 w-4/5 rounded-[18px] bg-white/80 border-2 border-[#3F292B]/20 animate-pulse" />
              </div>
            ) : sidekick.messages.length === 0 && !sidekick.sending ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto py-6 space-y-5">
                <div className="w-20 h-20 rounded-[24px] border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] flex items-center justify-center">
                  <Emoji emoji={modeMeta.emoji} size={44} />
                </div>
                <div className="space-y-2">
                  <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-extrabold text-[#3F292B] inline-flex items-center justify-center gap-2 flex-wrap">
                    <span>hey bestie, ready when you are</span>
                    <Emoji name="sparkles" size={22} />
                  </h2>
                  <p className="text-[0.9375rem] text-[#3F292B]/80 leading-relaxed">
                    sidekick knows your real open tasks, upcoming events, today&apos;s habits,
                    and free hours—ask anything, drop a question photo or PDF, or tell it to
                    add tasks straight to your board.
                  </p>
                </div>

                <div className="w-full space-y-2.5">
                  <p className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80">
                    try in {modeMeta.label} mode
                  </p>
                  <div className="flex flex-col gap-2">
                    {modeMeta.starters.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sidekick.sendMessage({ text: prompt })}
                        className="text-left rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] px-4 py-3 text-[0.875rem] font-bold text-[#3F292B] transition-all cursor-pointer shadow-[2px_2px_0_#3F292B] hover:-translate-y-0.5"
                      >
                        {prompt} →
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {sidekick.hasMoreMessages && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={sidekick.loadMoreMessages}
                      className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-4 py-1.5 font-mono-label text-[0.75rem] font-bold cursor-pointer"
                    >
                      load earlier messages
                    </button>
                  </div>
                )}
                {sidekick.messages.map((msg) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex flex-col items-end gap-1.5">
                        {msg.attachment && (
                          <span className="inline-flex items-center gap-1.5 rounded-[14px] border-2 border-[#3F292B] bg-[#78A2D2] text-[#3F292B] px-3 py-1 font-mono-label text-[0.8125rem] font-medium">
                            <Emoji name={msg.attachment.kind === 'pdf' ? 'page' : 'picture'} size={16} />
                            <span className="truncate max-w-[220px]">
                              {msg.attachment.name}
                            </span>
                          </span>
                        )}
                        {msg.content && (
                          <div className="max-w-[85%] sm:max-w-[75%] rounded-[18px] rounded-tr-sm border-2 border-[#3F292B] bg-[#3F292B] text-[#FFFDD0] px-4 py-3 text-[0.9375rem] font-bold leading-relaxed break-words">
                            {msg.content}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex flex-col items-start gap-2 max-w-[92%] sm:max-w-[84%]">
                      <div className="w-full rounded-[18px] rounded-tl-sm border-2 border-[#3F292B] bg-white px-4 py-3.5 space-y-2.5 shadow-[3px_3px_0_#3F292B]">
                        {highlightMsgId === msg.id ? (
                          <ReadAloudInlineBlock
                            id={`sidekick-hl-${msg.id}`}
                            text={msg.content.replace(/[#*_`~]/g, ' ').replace(/\s+/g, ' ').trim()}
                            defaultRate={ttsRate}
                            textClassName="text-[0.9375rem] leading-relaxed text-[#3F292B] whitespace-pre-wrap"
                          />
                        ) : (
                          <MarkdownContent content={msg.content} />
                        )}
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setHighlightMsgId((prev) => (prev === msg.id ? null : msg.id))
                            }
                            className={`neo-pill px-2.5 py-1 text-[0.75rem] font-bold inline-flex items-center gap-1 cursor-pointer ${
                              highlightMsgId === msg.id
                                ? 'bg-[#004F49] text-[#FFFDD0]'
                                : 'bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FEFFAF]'
                            }`}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>
                              {highlightMsgId === msg.id ? 'formatted view' : 'read-along highlight'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void sidekick.speakText(msg.content)}
                            aria-label="read reply aloud"
                            title="listen to reply"
                            className="inline-flex items-center gap-1 font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80 hover:text-[#3F292B] cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>listen</span>
                          </button>
                        </div>
                        <SimplifyButtonPanel
                          compact
                          sourceText={msg.content}
                          contextLabel="sidekick reply"
                          defaultRate={ttsRate}
                        />
                      </div>

                      {/* Indian Crisis Helplines & Help Now Support Card */}
                      {msg.isSafetyNotice && (
                        <div className="w-full rounded-[18px] border-2 border-[#3F292B] bg-[#FFBDC5] p-4 space-y-3 shadow-[3px_3px_0_#3F292B]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[0.9375rem] font-extrabold text-[#670626] inline-flex items-center gap-2 flex-wrap">
                              <Emoji name="yellow-heart" size={18} />
                              <span>you don&apos;t have to handle this alone — free 24/7 support</span>
                            </p>
                            {onOpenHelpNow && (
                              <button
                                type="button"
                                onClick={onOpenHelpNow}
                                className="neo-pill bg-[#FFFDD0] hover:bg-[#FEFFAF] text-[#3F292B] px-3 py-1.5 min-h-[40px] inline-flex items-center gap-1.5 font-extrabold cursor-pointer"
                              >
                                <Emoji name="sos" size={16} />
                                <span>open help now</span>
                              </button>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <a
                              href="tel:14416"
                              className="neo-btn bg-[#004F49] text-[#FFFDD0] px-3.5 py-2 min-h-[44px] font-extrabold text-[0.875rem] inline-flex items-center gap-1.5"
                            >
                              <Emoji name="phone" size={16} />
                              <span>call 14416 (Tele-MANAS)</span>
                            </a>
                            <a
                              href="tel:18008914416"
                              className="neo-btn bg-white text-[#3F292B] px-3.5 py-2 min-h-[44px] font-bold text-[0.875rem] inline-flex items-center gap-1.5"
                            >
                              <span>1-800-891-4416</span>
                            </a>
                            <a
                              href="tel:112"
                              className="neo-btn bg-[#670626] text-[#FFFDD0] px-3.5 py-2 min-h-[44px] font-extrabold text-[0.875rem] inline-flex items-center gap-1.5"
                            >
                              <Emoji name="siren" size={16} />
                              <span>emergency 112</span>
                            </a>
                          </div>

                          {(campusCounselling?.contact || campusCounselling?.name) && (
                            <div className="rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] px-3 py-2 text-[0.875rem] text-[#3F292B] space-y-0.5">
                              <p className="font-extrabold">
                                campus counselling{campusCounselling.name ? `: ${campusCounselling.name}` : ''}
                              </p>
                              {campusCounselling.contact && (
                                <p className="font-mono-label font-semibold text-[#670626]">
                                  {campusCounselling.contact}
                                </p>
                              )}
                              {campusCounselling.hours && (
                                <p className="text-[0.8125rem] text-[#3F292B]/80">
                                  {campusCounselling.hours}
                                </p>
                              )}
                            </div>
                          )}

                          <ul className="space-y-1.5">
                            {INDIAN_HELPLINES.map((h) => (
                              <li
                                key={h.name}
                                className="rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0] px-3 py-2 text-[0.875rem] text-[#3F292B]"
                              >
                                <span className="font-extrabold">{h.name}:</span>{' '}
                                <span className="font-mono-label font-medium text-[#670626]">
                                  {h.number}
                                </span>
                                <p className="text-[0.875rem] text-[#3F292B]/80 mt-0.5">
                                  {h.detail}
                                </p>
                              </li>
                            ))}
                          </ul>
                          <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/85 leading-relaxed">
                            {WELLBEING_DISCLAIMER}
                          </p>
                        </div>
                      )}

                      {/* Pine Teal Action Cards with Undo */}
                      {msg.actions.map((action) => (
                        <div
                          key={action.id}
                          className={`w-full rounded-[18px] border-2 border-[#3F292B] px-4 py-2.5 flex items-center justify-between gap-3 ${
                            action.undone
                              ? 'bg-white/75 text-[#3F292B]/80'
                              : 'bg-[#004F49] text-[#FFFDD0]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Check className="w-4 h-4 shrink-0" strokeWidth={3} />
                            <span
                              className={`text-[0.875rem] font-bold break-words ${
                                action.undone ? 'line-through' : ''
                              }`}
                            >
                              {action.label}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={action.undone}
                            onClick={() => void sidekick.undoAction(msg.id, action.id)}
                            className={`rounded-full border px-3 py-1 font-mono-label text-[0.8125rem] font-medium shrink-0 ${
                              action.undone
                                ? 'border-[#3F292B]/40 text-[#3F292B]/75 cursor-default'
                                : 'border-[#FFFDD0] text-[#FFFDD0] hover:bg-[#FFFDD0] hover:text-[#004F49] cursor-pointer'
                            }`}
                          >
                            {action.undone ? 'undone' : 'undo'}
                          </button>
                        </div>
                      ))}
                    </div>
                  );
                })}

                {/* Live Streaming Bubble */}
                {sidekick.sending && (
                  <div className="flex flex-col items-start gap-2 max-w-[92%] sm:max-w-[84%]">
                    <div className="w-full rounded-[18px] rounded-tl-sm border-2 border-[#3F292B] bg-white px-4 py-3.5 shadow-[3px_3px_0_#3F292B]">
                      {sidekick.streamingText ? (
                        <MarkdownContent content={sidekick.streamingText} />
                      ) : (
                        <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75 animate-pulse inline-flex items-center gap-1.5">
                          <span>sidekick is thinking…</span>
                          <Emoji name="sparkles" size={16} />
                        </p>
                      )}
                    </div>
                    {sidekick.streamingSafety && (
                      <div className="w-full rounded-[18px] border-2 border-[#3F292B] bg-[#FFBDC5] px-4 py-3 text-[0.875rem] font-bold text-[#670626] flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 flex-wrap">
                          <Emoji name="yellow-heart" size={16} />
                          <span>Tele-MANAS: 14416 / 1800-891-4416 · Emergency: 112</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href="tel:14416"
                            className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1 font-extrabold"
                          >
                            call 14416
                          </a>
                          {onOpenHelpNow && (
                            <button
                              type="button"
                              onClick={onOpenHelpNow}
                              className="neo-pill bg-[#FFFDD0] text-[#3F292B] px-3 py-1 font-extrabold cursor-pointer"
                            >
                              help now
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {sidekick.errorMessage && (
              <div
                role="alert"
                className="max-w-[92%] sm:max-w-[84%] rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-3 shadow-[4px_4px_0_#3F292B] flex flex-wrap items-center justify-between gap-3"
              >
                <p className="text-[0.875rem] font-extrabold text-[#3F292B] leading-snug inline-flex items-center gap-2">
                  <Emoji name="robot" size={18} />
                  <span>{sidekick.errorMessage.replace(/^🤖\s*/, '')}</span>
                </p>
                {sidekick.canRetry && (
                  <button
                    type="button"
                    disabled={sidekick.sending}
                    onClick={() => void sidekick.retryLastMessage()}
                    className="neo-pill bg-[#670626] text-[#FFFDD0] px-3.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#3F292B] disabled:opacity-50 shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>retry</span>
                  </button>
                )}
              </div>
            )}

            {sidekick.voiceNotice && (
              <div
                role="status"
                className="max-w-[92%] sm:max-w-[84%] rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-2.5 shadow-[3px_3px_0_#3F292B] flex items-center justify-between gap-3"
              >
                <p className="text-[0.875rem] font-extrabold text-[#3F292B] leading-snug inline-flex items-center gap-2">
                  <Emoji name="robot" size={18} />
                  <span>{sidekick.voiceNotice.replace(/^🤖\s*/, '')}</span>
                </p>
                <button
                  type="button"
                  onClick={sidekick.dismissVoiceNotice}
                  aria-label="dismiss voice notice"
                  className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer shrink-0"
                >
                  ok
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Composer */}
          <footer className="border-t-2 border-[#3F292B] bg-[#FFFDD0] p-3 sm:p-4 space-y-2 shrink-0">
            {(attachment || attachError || isRecording || transcribing) && (
              <div className="flex flex-wrap items-center gap-2">
                {attachment && (
                  <span className="inline-flex items-center gap-1.5 rounded-[14px] border-2 border-[#3F292B] bg-[#78A2D2] text-[#3F292B] px-3 py-1 font-mono-label text-[0.8125rem] font-medium">
                    <Emoji name={attachment.kind === 'pdf' ? 'page' : 'picture'} size={16} />
                    <span className="truncate max-w-[200px]">{attachment.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      aria-label="remove attachment"
                      className="hover:text-[#670626] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
                {isRecording && (
                  <span className="neo-pill bg-[#670626] text-[#FFFDD0] px-3 py-1 animate-pulse inline-flex items-center gap-1.5">
                    <Emoji name="mic" size={14} />
                    <span>listening… tap mic to stop</span>
                  </span>
                )}
                {transcribing && (
                  <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
                    <Emoji name="sparkles" size={14} />
                    <span>transcribing voice…</span>
                  </span>
                )}
                {attachError && (
                  <span className="text-[0.875rem] font-bold text-[#670626]">{attachError}</span>
                )}
              </div>
            )}

            <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={sidekick.sending}
                aria-label="attach image or PDF"
                title="attach question photo or PDF"
                className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#CDBDFF] disabled:opacity-50"
              >
                <Paperclip className="w-5 h-5" />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="ask sidekick anything..."
                disabled={sidekick.sending}
                className="neo-input flex-1 min-w-0 h-11 px-3.5 text-[0.9375rem] font-medium text-[#3F292B] placeholder:text-[#3F292B]/65"
              />

              <button
                type="button"
                onClick={() => void toggleVoiceInput()}
                disabled={sidekick.sending || transcribing}
                aria-label={isRecording ? 'stop voice input' : 'start voice input'}
                title="voice input"
                className={`w-11 h-11 rounded-[14px] border-2 border-[#3F292B] flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  isRecording
                    ? 'bg-[#670626] text-[#FFFDD0]'
                    : 'bg-[#F4A2D0] text-[#3F292B] hover:bg-[#CDBDFF]'
                }`}
              >
                {isRecording ? (
                  <MicOff className="w-5 h-5" />
                ) : (
                  <Mic className="w-5 h-5" />
                )}
              </button>

              <button
                type="submit"
                disabled={sidekick.sending || (!inputText.trim() && !attachment)}
                aria-label="send message"
                className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] bg-[#670626] text-[#FFFDD0] flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#66023C] disabled:opacity-45"
              >
                <ArrowRight className="w-5 h-5" strokeWidth={2.5} />
              </button>
            </form>
          </footer>
        </section>
      </div>

      {/* Mobile Chat History Drawer */}
      {mobileHistoryOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3F292B]/55 flex md:hidden"
          onClick={() => setMobileHistoryOpen(false)}
        >
          <div
            className="w-[82%] max-w-xs h-full bg-[#FFFDD0] border-r-2 border-[#3F292B] p-4 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <p className="font-display font-extrabold text-[1.125rem] text-[#3F292B] inline-flex items-center gap-2">
                <Emoji name="speech" size={20} />
                <span>conversations</span>
              </p>
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(false)}
                aria-label="close chat history"
                className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderHistorySidebarContent()}</div>
          </div>
        </div>
      )}

      {/* Memory Manager Modal */}
      <MemoryModal
        isOpen={memoryModalOpen}
        memories={sidekick.memories}
        memoryEnabled={sidekick.memoryEnabled}
        onToggleMemoryEnabled={onToggleMemoryEnabled}
        onAddMemory={(fact, cat: MemoryCategory) => sidekick.addMemory(fact, cat)}
        onUpdateMemory={sidekick.updateMemory}
        onDeleteMemory={sidekick.deleteMemory}
        onClose={() => setMemoryModalOpen(false)}
      />
    </div>
  );
};
