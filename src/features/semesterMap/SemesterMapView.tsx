import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { Emoji } from '../../components/Emoji';
import { addDays } from '../../lib/dateKeys';
import { useGentleMode } from '../../lib/gentleMode';
import type {
  CalendarEvent,
  MapTheme,
  NavSection,
  StudyFlashcard,
  StudyQuizSet,
  StudySubject,
  TaskItem,
} from '../../types';
import type { TaskInput } from '../todos/useTasks';
import { usePetContext } from '../pets/PetContext';
import { PetSvg } from '../pets/PetSvg';
import { buildWorlds, MAP_THEMES, type MapBoss, type MapLevel, type MapWorld } from './semesterMapUtils';
import type { SemesterMapApi } from './useSemesterMap';

interface SemesterMapViewProps {
  subjects: StudySubject[];
  flashcards: StudyFlashcard[];
  quizzes: StudyQuizSet[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  map: SemesterMapApi;
  onAddTask: (input: TaskInput) => Promise<unknown>;
  onNavigate: (section: NavSection) => void;
}

const LEVEL_STYLE: Record<MapLevel['status'], string> = {
  done: 'bg-[#CAD183]',
  weak: 'bg-[#FFB36B] shadow-[0_0_0_4px_rgba(255,140,40,0.35)]',
  todo: 'bg-white',
};

function Ring({ pct, size = 84 }: { pct: number; size?: number }) {
  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#3F292B22" strokeWidth={7} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#004F49"
        strokeWidth={7}
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct / 100)}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="54%" textAnchor="middle" fontSize={size / 4.4} fontWeight={800} fill="currentColor">
        {pct}%
      </text>
    </svg>
  );
}

const WorldColumn: React.FC<{
  world: MapWorld;
  theme: MapTheme;
  gentle: boolean;
  onPickLevel: (w: MapWorld, l: MapLevel) => void;
  onPickBoss: (w: MapWorld, b: MapBoss) => void;
}> = ({ world, theme, gentle, onPickLevel, onPickBoss }) => {
  const petCtx = usePetContext();
  const t = MAP_THEMES[theme];
  const dark = theme === 'space';
  const hereIdx = world.levels.findIndex((l) => l.status !== 'done');
  const levels = gentle && world.nextLevel ? [world.nextLevel] : world.levels;
  const bosses = gentle ? [] : world.bosses;
  const hasUpcomingBoss = !gentle && world.bosses.some((b) => !b.defeated && b.daysLeft >= 0);

  return (
    <div className="neo-card p-4 w-full md:w-[340px] shrink-0 min-w-0 overflow-hidden space-y-3" style={{ background: t.bg, color: dark ? '#FFFDD0' : '#3F292B' }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-display text-[1.125rem] font-bold flex items-start gap-2 min-w-0" title={world.subject.name}>
            <span className="shrink-0 mt-0.5"><Emoji emoji={world.emoji} size={24} /></span>
            <span className="min-w-0 break-words line-clamp-2 leading-snug">{world.subject.name}</span>
          </p>
          {!gentle && world.bosses.find((b) => !b.defeated && b.daysLeft >= 0) && (
            <p className="font-mono-label text-[0.6875rem] opacity-80">
              {world.readinessPct}% ready for {world.bosses.find((b) => !b.defeated && b.daysLeft >= 0)!.title}
            </p>
          )}
        </div>
        <span className="neo-pill shrink-0 whitespace-nowrap px-2 py-0.5 text-[0.75rem] font-bold" style={{ background: world.color, color: '#3F292B' }}>
          {world.doneCount}/{world.levels.length}
        </span>
      </div>
      <div className="h-2.5 rounded-full border-2 border-[#3F292B] bg-white overflow-hidden">
        <div className="h-full bg-[#004F49] motion-safe:transition-all" style={{ width: `${world.readinessPct}%` }} />
      </div>

      {world.behind && !gentle && (
        <div className="rounded-[12px] border-2 border-[#3F292B] bg-[#FEFFAF] p-2.5 text-[0.8125rem] font-bold text-[#3F292B] break-words">
          🧭 catch-up route: focus on{' '}
          {[...world.weakLevels, ...world.levels.filter((l) => l.status === 'todo')]
            .slice(0, 3)
            .map((l) => l.title)
            .join(', ')}{' '}
          first. you’ve got this.
        </div>
      )}

      {gentle && (
        <p className="text-[0.8125rem] font-bold opacity-90">just the next small step:</p>
      )}

      {levels.length === 0 ? (
        <p className="text-[0.8125rem] font-medium opacity-80">no topics yet — add units in Study Lab.</p>
      ) : (
        <ol className="relative pt-8 pb-1 min-w-0">
          {levels.map((l, i) => {
            // Winding path that always stays inside the card: indent 0–30% of the row width.
            const indentPct = gentle ? 0 : Math.round(((Math.sin(i * 1.1) + 1) / 2) * 30);
            const isHere = !gentle && world.levels.indexOf(l) === hereIdx;
            return (
              <li
                key={l.id}
                className={`relative flex items-center gap-2.5 min-w-0 ${isHere ? 'mt-9 mb-2.5 first:mt-0' : 'my-2.5'}`}
                style={{ paddingLeft: `${indentPct}%` }}
              >
                {i > 0 && (
                  <span
                    aria-hidden
                    className="absolute -top-3 h-3 border-l-[3px] border-dashed"
                    style={{ left: `calc(${indentPct}% + 20px)`, borderColor: t.path, opacity: 0.4 }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => onPickLevel(world, l)}
                  title={`${l.title} — ${l.why}`}
                  className={`relative shrink-0 w-11 h-11 rounded-full border-[3px] border-[#3F292B] flex items-center justify-center text-[0.875rem] font-extrabold text-[#3F292B] cursor-pointer ${LEVEL_STYLE[l.status]}`}
                >
                  {l.status === 'done' ? '✓' : l.status === 'weak' ? '!' : world.levels.indexOf(l) + 1}
                  {isHere && (
                    petCtx?.activePet && petCtx.settings.enabled ? (
                      <span
                        className="absolute -top-9 left-1/2 -translate-x-1/2 pointer-events-none"
                        aria-label={hasUpcomingBoss ? `${petCtx.activePet.name} ready for exam boss` : 'you are here'}
                      >
                        <PetSvg
                          species={petCtx.activePet.species}
                          accessory={petCtx.activePet.activeAccessory}
                          evolution={petCtx.activeEvolution}
                          pose={hasUpcomingBoss ? 'idle' : 'wave'}
                          prop={hasUpcomingBoss ? 'armour' : 'none'}
                          animate={petCtx.animationsEnabled}
                          size={44}
                        />
                      </span>
                    ) : (
                      <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[1.125rem] motion-safe:animate-bounce" aria-label="you are here">
                        📍
                      </span>
                    )
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onPickLevel(world, l)}
                  title={l.title}
                  className="min-w-0 flex-1 text-left text-[0.75rem] font-bold leading-snug opacity-90 break-words line-clamp-2 cursor-pointer bg-transparent border-0 p-0"
                  style={{ color: 'inherit' }}
                >
                  {l.title}
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {!gentle && world.checkpoints.length > 0 && (
        <div className="space-y-1">
          <p className="font-mono-label text-[0.6875rem] font-semibold opacity-80">checkpoints</p>
          <ul className="space-y-1">
            {world.checkpoints.slice(0, 6).map((c) => (
              <li key={c.id} className="text-[0.75rem] font-bold flex items-start gap-1.5 min-w-0">
                <span className="shrink-0">{c.done ? '🚩' : '🏳️'}</span>
                <span className={`min-w-0 flex-1 break-words ${c.done ? 'line-through opacity-70' : ''}`}>{c.title}</span>
                {c.atMs && <span className="shrink-0 opacity-60 font-mono-label">{new Date(c.atMs).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {bosses.map((b) => (
        <React.Fragment key={b.eventId}>
          <button
            type="button"
            onClick={() => onPickBoss(world, b)}
            className={`w-full neo-card-sm px-3 py-2.5 text-left cursor-pointer ${b.defeated ? 'bg-[#CAD183]' : 'bg-[#670626] text-[#FFFDD0]'}`}
          >
            <span className="font-bold text-[0.9375rem] flex items-start gap-2 min-w-0 break-words">
              {b.defeated ? '🏆' : '👾'} {b.title}
            </span>
            <span className="block font-mono-label text-[0.6875rem] opacity-85">
              {b.defeated ? `defeated${b.marks ? ` · ${b.marks}` : ''}` : b.daysLeft > 0 ? `boss in ${b.daysLeft} day${b.daysLeft === 1 ? '' : 's'}` : b.daysLeft === 0 ? 'boss battle today' : 'tap to mark it done'}
            </span>
          </button>
          {b.daysLeft < 0 && (
            <p className="text-center text-[0.75rem] font-bold opacity-85">⛺ rest stop — recover before the next level</p>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

export const SemesterMapView: React.FC<SemesterMapViewProps> = ({
  subjects,
  flashcards,
  quizzes,
  tasks,
  events,
  map,
  onAddTask,
  onNavigate,
}) => {
  const gentle = useGentleMode();
  const worlds = useMemo(
    () => buildWorlds({ subjects, flashcards, quizzes, tasks, events, bosses: map.bosses }),
    [subjects, flashcards, quizzes, tasks, events, map.bosses]
  );
  const [mobileIdx, setMobileIdx] = useState(0);
  const [level, setLevel] = useState<{ w: MapWorld; l: MapLevel } | null>(null);
  const [boss, setBoss] = useState<{ w: MapWorld; b: MapBoss } | null>(null);
  const [marks, setMarks] = useState('');
  const [prepNote, setPrepNote] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [subjName, setSubjName] = useState('');
  const [outline, setOutline] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const touchX = useRef<number | null>(null);

  const allLevels = worlds.flatMap((w) => w.levels);
  const coverage = allLevels.length ? Math.round((allLevels.filter((l) => l.status === 'done').length / allLevels.length) * 100) : 0;
  const cleared = worlds.filter((w) => w.levels.length > 0 && w.readinessPct === 100).map((w) => w.subject.id);
  const bossesBeaten = map.bosses.filter((b) => b.defeated).length;
  const unlockScore = map.clearedSubjectIds.length + bossesBeaten;

  useEffect(() => {
    if (cleared.some((id) => !map.clearedSubjectIds.includes(id))) void map.markWorldsCleared(cleared);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleared.join(','), map.clearedSubjectIds.join(',')]);

  useEffect(() => {
    if (mobileIdx >= worlds.length) setMobileIdx(Math.max(0, worlds.length - 1));
  }, [worlds.length, mobileIdx]);

  const prepareForBattle = async (w: MapWorld, b: MapBoss) => {
    const focus = [...w.weakLevels, ...w.levels.filter((l) => l.status === 'todo')].slice(0, 5);
    if (focus.length === 0) {
      setPrepNote('every topic is covered — a quick mock test in Study Lab is a great final round.');
      return;
    }
    const daysAvail = Math.max(1, Math.min(focus.length, b.daysLeft - 1));
    await Promise.all(
      focus.map((l, i) => {
        const day = addDays(new Date(), 1 + Math.floor((i * daysAvail) / focus.length));
        day.setHours(19, 0, 0, 0);
        return onAddTask({
          title: `revise ${l.title} (${w.subject.name})`.slice(0, 200),
          quadrant: 'q2',
          font: 'Bricolage Grotesque',
          color: '#004F49',
          dueAt: Timestamp.fromDate(day),
          source: 'exam_planner',
        });
      })
    );
    setPrepNote(`added ${focus.length} revision task${focus.length === 1 ? '' : 's'} before the exam ⚔️`);
  };

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = await map.createManualSubject(subjName, outline);
    setAddError(err);
    if (!err) {
      setSubjName('');
      setOutline('');
      setAdding(false);
    }
  };

  return (
    <div className="space-y-5 pb-32 md:pb-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">your syllabus as a game map</p>
          <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-bold inline-flex items-center gap-3">
            <Emoji emoji="🗺️" size={36} />
            Semester Map
          </h1>
        </div>
        {worlds.length > 0 && (
          <div className="flex items-center gap-3 text-[#3F292B]">
            <Ring pct={coverage} />
            <div className="text-[0.8125rem] font-bold space-y-0.5">
              <p>syllabus covered</p>
              <p className="font-mono-label text-[0.6875rem] opacity-70">
                {map.clearedSubjectIds.length} world{map.clearedSubjectIds.length === 1 ? '' : 's'} cleared · {bossesBeaten} boss
                {bossesBeaten === 1 ? '' : 'es'} beaten
              </p>
            </div>
          </div>
        )}
      </header>

      <div className="flex flex-wrap items-center gap-1.5">
        {(Object.keys(MAP_THEMES) as MapTheme[]).map((key) => {
          const locked = unlockScore < MAP_THEMES[key].unlockAt;
          return (
            <button
              key={key}
              type="button"
              disabled={locked}
              onClick={() => void map.saveSettings({ theme: key })}
              title={locked ? `clear ${MAP_THEMES[key].unlockAt} worlds or bosses to unlock` : undefined}
              className={`neo-pill px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                map.theme === key ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'
              }`}
            >
              {locked ? '🔒 ' : ''}
              {MAP_THEMES[key].label}
            </button>
          );
        })}
        <button type="button" onClick={() => setAdding((a) => !a)} className="neo-pill bg-[#FEFFAF] px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer ml-auto">
          + add subject
        </button>
      </div>

      {adding && (
        <form onSubmit={addSubject} className="neo-card bg-white p-4 space-y-2.5">
          <input
            value={subjName}
            onChange={(e) => setSubjName(e.target.value.slice(0, 160))}
            placeholder="subject, e.g. DBMS"
            className="neo-input w-full min-h-[44px] px-3 bg-white text-[0.9375rem]"
          />
          <textarea
            value={outline}
            onChange={(e) => setOutline(e.target.value.slice(0, 4000))}
            rows={4}
            placeholder={'one unit per line, topics after a colon:\nUnit 1 Intro: ER model, keys, relational algebra\nUnit 2 SQL: joins, subqueries'}
            className="neo-input w-full px-3 py-2 bg-white text-[0.875rem]"
          />
          {addError && <p className="text-[0.8125rem] font-bold text-[#670626]">{addError}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer">
              add world
            </button>
            <button type="button" onClick={() => onNavigate('study')} className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer">
              or upload a syllabus in Study Lab →
            </button>
          </div>
        </form>
      )}

      {worlds.length === 0 ? (
        <div className="neo-card bg-white p-6 text-center space-y-2">
          <Emoji emoji="🗺️" size={48} />
          <p className="font-display text-[1.25rem] font-bold text-[#3F292B]">your map is empty</p>
          <p className="text-[0.9375rem] font-medium text-[#3F292B]/75">
            upload a syllabus in Study Lab or add a subject above — each subject becomes a world, its exams become bosses.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop: worlds side by side */}
          <div className="hidden md:flex gap-4 overflow-x-auto pb-3 items-start">
            {worlds.map((w) => (
              <WorldColumn
                key={w.subject.id}
                world={w}
                theme={map.theme}
                gentle={gentle}
                onPickLevel={(ww, l) => setLevel({ w: ww, l })}
                onPickBoss={(ww, b) => {
                  setBoss({ w: ww, b });
                  setMarks(b.marks ?? '');
                  setPrepNote(null);
                }}
              />
            ))}
          </div>
          {/* Mobile: one world at a time, swipe between */}
          <div
            className="md:hidden space-y-3"
            onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX.current === null) return;
              const dx = e.changedTouches[0].clientX - touchX.current;
              touchX.current = null;
              if (Math.abs(dx) < 50) return;
              setMobileIdx((i) => Math.min(worlds.length - 1, Math.max(0, i + (dx < 0 ? 1 : -1))));
            }}
          >
            <div className="flex items-center justify-between">
              <button type="button" disabled={mobileIdx === 0} onClick={() => setMobileIdx((i) => i - 1)} className="neo-pill bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer" aria-label="previous world">
                ←
              </button>
              <span className="font-mono-label text-[0.75rem]">
                world {mobileIdx + 1} of {worlds.length} · swipe
              </span>
              <button type="button" disabled={mobileIdx >= worlds.length - 1} onClick={() => setMobileIdx((i) => i + 1)} className="neo-pill bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer" aria-label="next world">
                →
              </button>
            </div>
            {worlds[mobileIdx] && (
              <WorldColumn
                world={worlds[mobileIdx]}
                theme={map.theme}
                gentle={gentle}
                onPickLevel={(ww, l) => setLevel({ w: ww, l })}
                onPickBoss={(ww, b) => {
                  setBoss({ w: ww, b });
                  setMarks(b.marks ?? '');
                  setPrepNote(null);
                }}
              />
            )}
          </div>
        </>
      )}

      {level && (
        <div className="fixed inset-0 z-[70] bg-[#3F292B]/50 flex items-end sm:items-center justify-center p-3" onClick={() => setLevel(null)}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="neo-card bg-[#FFFDD0] w-full max-w-sm p-5 space-y-3">
            <p className="font-mono-label text-[0.75rem] text-[#3F292B]/65">
              {level.w.subject.name} · {level.l.unitTitle}
            </p>
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B]">{level.l.title}</h2>
            <p className="text-[0.9375rem] font-medium text-[#3F292B]">
              {level.l.status === 'done' ? '✅ cleared' : level.l.status === 'weak' ? '🟠 weak spot' : '⬜ not cleared yet'} — {level.l.why}
            </p>
            <p className="text-[0.8125rem] text-[#3F292B]/75">clear it by mastering its flashcards, scoring 70%+ on a quiz, or finishing its tasks.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => onNavigate('study')} className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-3.5 py-2 text-[0.8125rem] font-bold cursor-pointer">
                revise in Study Lab
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onAddTask({
                    title: `revise ${level.l.title} (${level.w.subject.name})`.slice(0, 200),
                    quadrant: 'q2',
                    font: 'Bricolage Grotesque',
                    color: '#004F49',
                    dueAt: null,
                  });
                  setLevel(null);
                }}
                className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
              >
                + make it a task
              </button>
            </div>
          </div>
        </div>
      )}

      {boss && (
        <div className="fixed inset-0 z-[70] bg-[#3F292B]/50 flex items-end sm:items-center justify-center p-3" onClick={() => setBoss(null)}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="neo-card bg-[#FFFDD0] w-full max-w-md p-5 space-y-3 max-h-[88vh] overflow-y-auto">
            <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              {boss.b.defeated ? '🏆' : '👾'} {boss.b.title}
            </h2>
            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]">
              {boss.b.daysLeft > 0 ? `${boss.b.daysLeft} day${boss.b.daysLeft === 1 ? '' : 's'} to go` : boss.b.daysLeft === 0 ? 'today' : 'done'} ·{' '}
              {boss.w.readinessPct}% of {boss.w.subject.name} covered
            </p>
            {boss.w.weakLevels.length > 0 && (
              <p className="text-[0.875rem] text-[#3F292B]">
                <b>weak topics:</b> {boss.w.weakLevels.map((l) => l.title).join(', ')}
              </p>
            )}
            {boss.w.levels.some((l) => l.status === 'todo') && (
              <p className="text-[0.875rem] text-[#3F292B]">
                <b>not revised yet:</b>{' '}
                {boss.w.levels
                  .filter((l) => l.status === 'todo')
                  .slice(0, 6)
                  .map((l) => l.title)
                  .join(', ')}
              </p>
            )}
            {!boss.b.defeated && boss.b.daysLeft >= 0 && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void prepareForBattle(boss.w, boss.b)} className="neo-btn bg-[#670626] text-[#FFFDD0] px-3.5 py-2 text-[0.8125rem] font-bold cursor-pointer">
                  ⚔️ prepare for battle
                </button>
                <button type="button" onClick={() => onNavigate('calendar')} className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer">
                  open Exam Planner →
                </button>
              </div>
            )}
            {prepNote && <p className="text-[0.875rem] font-bold text-[#004F49]">{prepNote}</p>}
            <div className="border-t border-[#3F292B]/15 pt-3 space-y-2">
              <p className="text-[0.8125rem] font-bold text-[#3F292B]">exam done? mark the boss as defeated (marks optional, private)</p>
              <div className="flex gap-2">
                <input
                  value={marks}
                  onChange={(e) => setMarks(e.target.value.slice(0, 40))}
                  placeholder="marks (optional)"
                  className="neo-input flex-1 min-h-[40px] px-3 bg-white text-[0.875rem]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await map.setBossDefeated(boss.b.eventId, !boss.b.defeated, marks);
                    setBoss(null);
                  }}
                  className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-3.5 py-2 text-[0.8125rem] font-bold cursor-pointer"
                >
                  {boss.b.defeated ? 'undo' : 'defeated 🏆'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
