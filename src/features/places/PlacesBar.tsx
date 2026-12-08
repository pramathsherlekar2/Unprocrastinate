import React, { useState } from 'react';
import { Emoji } from '../../components/Emoji';
import type { TaskItem } from '../../types';
import type { PlacesApi } from './usePlaces';

const PLACE_EMOJIS = ['📚', '🏫', '🏠', '🛏️', '☕', '🚌', '🏋️', '📍'];

interface PlacesBarProps {
  placesApi: PlacesApi;
  tasks: TaskItem[];
  freshStart?: { overdueCount: number; onOpen: () => void };
}

/** Place filter chips + manager, shown above the to-do list. */
export const PlacesBar: React.FC<PlacesBarProps> = ({ placesApi, tasks, freshStart }) => {
  const { places, activePlaceId, setActivePlaceId } = placesApi;
  const [managing, setManaging] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('📚');
  const [withLocation, setWithLocation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openCount = (placeId: string) => tasks.filter((t) => !t.completed && t.placeId === placeId).length;

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const err = await placesApi.addPlace(name, emoji, withLocation);
    setSaving(false);
    setError(err);
    if (!err) {
      setName('');
      setWithLocation(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {freshStart && freshStart.overdueCount > 0 && (
          <button
            type="button"
            onClick={freshStart.onOpen}
            className="neo-pill bg-[#CAD183] px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
          >
            🌱 fresh start ({freshStart.overdueCount})
          </button>
        )}
        {places.length > 0 && (
          <button
            type="button"
            aria-pressed={activePlaceId === null}
            onClick={() => setActivePlaceId(null)}
            className={`neo-pill px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer ${activePlaceId === null ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'}`}
          >
            all places
          </button>
        )}
        {places.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={activePlaceId === p.id}
            onClick={() => setActivePlaceId(activePlaceId === p.id ? null : p.id)}
            className={`neo-pill px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer ${activePlaceId === p.id ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'}`}
          >
            {p.emoji} {p.name} <span className="opacity-70">{openCount(p.id)}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setManaging((m) => !m)}
          className="neo-pill bg-[#FFFDD0] px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
        >
          {places.length === 0 ? '📍 add places' : managing ? 'done' : '⚙️ places'}
        </button>
      </div>

      {managing && (
        <div className="rounded-[14px] border-2 border-[#3F292B] bg-white p-3 space-y-2.5">
          <form onSubmit={add} className="space-y-2">
            <div className="flex flex-wrap gap-1">
              {PLACE_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  aria-pressed={emoji === em}
                  onClick={() => setEmoji(em)}
                  className={`w-8 h-8 rounded-[8px] border-2 border-[#3F292B] cursor-pointer ${emoji === em ? 'bg-[#CDBDFF]' : 'bg-white'}`}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 40))}
                placeholder="e.g. library, hostel, college"
                className="neo-input flex-1 min-h-[40px] px-3 bg-white text-[0.875rem]"
              />
              <button type="submit" disabled={saving} className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-60">
                {saving ? '…' : 'add'}
              </button>
            </div>
            <label className="flex items-start gap-2 text-[0.75rem] font-medium text-[#3F292B] cursor-pointer">
              <input type="checkbox" checked={withLocation} onChange={(e) => setWithLocation(e.target.checked)} className="w-4 h-4 mt-0.5 accent-[#3F292B]" />
              <span>save my current location for this place (rounded to ~100 m, stored privately)</span>
            </label>
          </form>
          {error && <p className="text-[0.75rem] font-bold text-[#670626]">{error}</p>}

          {places.length > 0 && (
            <ul className="space-y-1">
              {places.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 text-[0.8125rem] text-[#3F292B]">
                  <span className="font-bold">
                    {p.emoji} {p.name}
                    {p.lat !== null && <span className="ml-1 font-mono-label text-[0.6875rem] text-[#3F292B]/55">📡 location saved</span>}
                  </span>
                  <button type="button" onClick={() => void placesApi.deletePlace(p.id)} className="text-[0.75rem] font-bold underline cursor-pointer">
                    remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <label className="flex items-start gap-2 text-[0.75rem] font-medium text-[#3F292B] cursor-pointer border-t border-[#3F292B]/15 pt-2">
            <input
              type="checkbox"
              checked={placesApi.locationOn}
              onChange={(e) => placesApi.setLocationEnabled(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-[#3F292B]"
            />
            <span>
              switch my list automatically when I’m at a saved place. checked only while the app is open — never in the
              background. turn off anytime.
            </span>
          </label>
          {placesApi.locationError && placesApi.locationOn && (
            <p className="text-[0.75rem] font-bold text-[#670626]">{placesApi.locationError}</p>
          )}
        </div>
      )}
    </div>
  );
};

export const PlaceBanner: React.FC<{ placesApi: PlacesApi; tasks: TaskItem[]; onOpenTodo: () => void }> = ({
  placesApi,
  tasks,
  onOpenTodo,
}) => {
  const place = placesApi.places.find((p) => p.id === placesApi.detectedPlaceId);
  if (!place) return null;
  const count = tasks.filter((t) => !t.completed && t.placeId === place.id).length;
  if (count === 0) return null;
  return (
    <button
      type="button"
      onClick={() => {
        placesApi.setActivePlaceId(place.id);
        onOpenTodo();
      }}
      className="w-full text-left neo-card-sm bg-[#FEFFAF] px-4 py-3 font-bold text-[0.9375rem] text-[#3F292B] inline-flex items-center gap-2 cursor-pointer"
    >
      <Emoji emoji="📍" size={20} />
      you’re at the {place.name.toLowerCase()} — {count} task{count === 1 ? '' : 's'} for here
    </button>
  );
};
