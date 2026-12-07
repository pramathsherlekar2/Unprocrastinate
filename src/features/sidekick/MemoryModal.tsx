import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import type { MemoryCategory, SidekickMemory } from '../../types';
import { MEMORY_CATEGORIES } from './sidekickUtils';

interface MemoryModalProps {
  isOpen: boolean;
  memories: SidekickMemory[];
  memoryEnabled: boolean;
  onToggleMemoryEnabled: (enabled: boolean) => Promise<void>;
  onAddMemory: (fact: string, category: MemoryCategory) => Promise<string | null>;
  onUpdateMemory: (id: string, fact: string, category: MemoryCategory) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onClose: () => void;
}

export const MemoryModal: React.FC<MemoryModalProps> = ({
  isOpen,
  memories,
  memoryEnabled,
  onToggleMemoryEnabled,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onClose,
}) => {
  const [newFact, setNewFact] = useState('');
  const [newCategory, setNewCategory] = useState<MemoryCategory>('goal');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFact, setEditFact] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryCategory>('other');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFact.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      await onAddMemory(trimmed, newCategory);
      setNewFact('');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editFact.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      await onUpdateMemory(id, trimmed, editCategory);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/55 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="sidekick remembers manager"
        className="neo-card w-full max-w-lg max-h-[88vh] flex flex-col p-5 sm:p-6 space-y-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-[#3F292B]">
              🧠 sidekick remembers
            </h2>
            <p className="font-mono-label text-xs text-[#3F292B]/75 mt-0.5">
              facts you share help sidekick personalize replies without repeating yourself.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close memory modal"
            className="w-9 h-9 rounded-xl border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Memory ON / OFF Switch */}
        <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FFFDD0] px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-[#3F292B]">
              {memoryEnabled ? 'memory is on ✨' : 'memory is paused 💤'}
            </p>
            <p className="font-mono-label text-[11px] text-[#3F292B]/70">
              {memoryEnabled
                ? 'sidekick uses and updates saved facts in chats.'
                : 'saved facts are hidden from prompts until you turn memory back on.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onToggleMemoryEnabled(!memoryEnabled)}
            className={`neo-pill px-3.5 py-2 cursor-pointer font-bold shrink-0 ${
              memoryEnabled
                ? 'bg-[#004F49] text-[#FFFDD0]'
                : 'bg-[#FFBDC5] text-[#3F292B]'
            }`}
          >
            {memoryEnabled ? 'on' : 'off'}
          </button>
        </div>

        {/* Add Memory Manually */}
        <form onSubmit={(e) => void handleAdd(e)} className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {MEMORY_CATEGORIES.map((cat) => {
              const active = newCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setNewCategory(cat.id)}
                  className={`neo-pill px-2.5 py-1 text-[11px] cursor-pointer ${
                    active ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                  }`}
                >
                  {cat.emoji} {cat.label}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newFact}
              onChange={(e) => setNewFact(e.target.value)}
              maxLength={240}
              placeholder="e.g. CSE 2nd year · studies best after 8pm"
              className="flex-1 min-w-0 rounded-xl border-2 border-[#3F292B] bg-white px-3 py-2 text-sm text-[#3F292B] focus:outline-none focus:ring-2 focus:ring-[#670626]"
            />
            <button
              type="submit"
              disabled={!newFact.trim() || saving}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>add</span>
            </button>
          </div>
        </form>

        {/* Saved Memory List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {memories.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/40 bg-[#FEFFAF]/60 p-6 text-center space-y-1.5">
              <p className="text-sm font-extrabold text-[#3F292B]">
                no saved memories yet 🧠
              </p>
              <p className="font-mono-label text-xs text-[#3F292B]/70">
                mention your branch, year, or goals in chat—or add a note above.
              </p>
            </div>
          ) : (
            memories.map((mem) => {
              const catMeta =
                MEMORY_CATEGORIES.find((c) => c.id === mem.category) ??
                MEMORY_CATEGORIES[4];
              const isEditing = editingId === mem.id;

              return (
                <div
                  key={mem.id}
                  className="rounded-2xl border-2 border-[#3F292B] bg-white p-3 space-y-2"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {MEMORY_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setEditCategory(cat.id)}
                            className={`neo-pill px-2 py-0.5 text-[10px] cursor-pointer ${
                              editCategory === cat.id
                                ? 'bg-[#3F292B] text-[#FFFDD0]'
                                : 'bg-[#FFFDD0] text-[#3F292B]'
                            }`}
                          >
                            {cat.emoji} {cat.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={editFact}
                        onChange={(e) => setEditFact(e.target.value)}
                        maxLength={240}
                        className="w-full rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/60 px-3 py-1.5 text-sm text-[#3F292B]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer"
                        >
                          cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(mem.id)}
                          className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1 cursor-pointer"
                        >
                          save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="inline-block neo-pill bg-[#FEFFAF] text-[#3F292B] px-2 py-0.5 text-[10px] mb-1">
                          {catMeta.emoji} {catMeta.label}
                        </span>
                        <p className="text-sm font-bold text-[#3F292B] break-words">
                          {mem.fact}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(mem.id);
                            setEditFact(mem.fact);
                            setEditCategory(mem.category);
                          }}
                          aria-label={`edit memory "${mem.fact}"`}
                          className="w-8 h-8 rounded-lg hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteMemory(mem.id)}
                          aria-label={`delete memory "${mem.fact}"`}
                          className="w-8 h-8 rounded-lg hover:bg-[#FFBDC5] flex items-center justify-center text-[#670626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
