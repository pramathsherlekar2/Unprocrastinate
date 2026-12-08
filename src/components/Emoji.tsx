import React, { useEffect, useState } from 'react';

const CDN_BASE = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';

export interface FluentEmojiSpec {
  path: string;
  fallback: string;
}

export const FLUENT_EMOJIS = {
  'melting-face': { path: 'Melting face/3D/melting_face_3d.png', fallback: '🫠' },
  refresh: { path: 'Counterclockwise arrows button/3D/counterclockwise_arrows_button_3d.png', fallback: '🔄' },
  sparkles: { path: 'Sparkles/3D/sparkles_3d.png', fallback: '✨' },
  'sweat-smile': { path: 'Grinning face with sweat/3D/grinning_face_with_sweat_3d.png', fallback: '😅' },
  email: { path: 'E-mail/3D/e-mail_3d.png', fallback: '📧' },
  envelope: { path: 'Envelope/3D/envelope_3d.png', fallback: '✉️' },
  wave: { path: 'Waving hand/Default/3D/waving_hand_3d_default.png', fallback: '👋' },
  key: { path: 'Key/3D/key_3d.png', fallback: '🔑' },
  rocket: { path: 'Rocket/3D/rocket_3d.png', fallback: '🚀' },
  id: { path: 'Identification card/3D/identification_card_3d.png', fallback: '🪪' },
  lock: { path: 'Locked/3D/locked_3d.png', fallback: '🔒' },
  books: { path: 'Books/3D/books_3d.png', fallback: '📚' },
  fire: { path: 'Fire/3D/fire_3d.png', fallback: '🔥' },
  check: { path: 'Check mark button/3D/check_mark_button_3d.png', fallback: '✅' },
  scroll: { path: 'Scroll/3D/scroll_3d.png', fallback: '📜' },
  robot: { path: 'Robot/3D/robot_3d.png', fallback: '🤖' },
  stopwatch: { path: 'Stopwatch/3D/stopwatch_3d.png', fallback: '⏱️' },
  skull: { path: 'Skull/3D/skull_3d.png', fallback: '💀' },
  target: { path: 'Bullseye/3D/bullseye_3d.png', fallback: '🎯' },
  camera: { path: 'Camera/3D/camera_3d.png', fallback: '📸' },
  pin: { path: 'Round pushpin/3D/round_pushpin_3d.png', fallback: '📍' },
  trophy: { path: 'Trophy/3D/trophy_3d.png', fallback: '🏆' },
  'raising-hands': { path: 'Raising hands/Default/3D/raising_hands_3d_default.png', fallback: '🙌' },
  paperclip: { path: 'Paperclip/3D/paperclip_3d.png', fallback: '📎' },
  'spiral-calendar': { path: 'Spiral calendar/3D/spiral_calendar_3d.png', fallback: '🗓️' },
  school: { path: 'School/3D/school_3d.png', fallback: '🏫' },
  calendar: { path: 'Calendar/3D/calendar_3d.png', fallback: '📅' },
  hourglass: { path: 'Hourglass not done/3D/hourglass_not_done_3d.png', fallback: '⏳' },
  dividers: { path: 'Card index dividers/3D/card_index_dividers_3d.png', fallback: '🗂️' },
  warning: { path: 'Warning/3D/warning_3d.png', fallback: '⚠️' },
  pencil: { path: 'Pencil/3D/pencil_3d.png', fallback: '✏️' },
  trash: { path: 'Wastebasket/3D/wastebasket_3d.png', fallback: '🗑️' },
  'down-arrow': { path: 'Down arrow/3D/down_arrow_3d.png', fallback: '⬇️' },
  'up-arrow': { path: 'Up arrow/3D/up_arrow_3d.png', fallback: '⬆️' },
  memo: { path: 'Memo/3D/memo_3d.png', fallback: '📝' },
  lightning: { path: 'High voltage/3D/high_voltage_3d.png', fallback: '⚡' },
  laptop: { path: 'Laptop/3D/laptop_3d.png', fallback: '💻' },
  tools: { path: 'Hammer and wrench/3D/hammer_and_wrench_3d.png', fallback: '🛠️' },
  inbox: { path: 'Inbox tray/3D/inbox_tray_3d.png', fallback: '📥' },
  alarm: { path: 'Alarm clock/3D/alarm_clock_3d.png', fallback: '⏰' },
  save: { path: 'Floppy disk/3D/floppy_disk_3d.png', fallback: '💾' },
  coffee: { path: 'Hot beverage/3D/hot_beverage_3d.png', fallback: '☕' },
  party: { path: 'Party popper/3D/party_popper_3d.png', fallback: '🎉' },
  tomato: { path: 'Tomato/3D/tomato_3d.png', fallback: '🍅' },
  'love-letter': { path: 'Love letter/3D/love_letter_3d.png', fallback: '💌' },
  droplet: { path: 'Droplet/3D/droplet_3d.png', fallback: '💧' },
  speech: { path: 'Speech balloon/3D/speech_balloon_3d.png', fallback: '💬' },
  prohibited: { path: 'Prohibited/3D/prohibited_3d.png', fallback: '🚫' },
  eyes: { path: 'Eyes/3D/eyes_3d.png', fallback: '👀' },
  muscle: { path: 'Flexed biceps/Default/3D/flexed_biceps_3d_default.png', fallback: '💪' },
  'bar-chart': { path: 'Bar chart/3D/bar_chart_3d.png', fallback: '📊' },
  medal: { path: '1st place medal/3D/1st_place_medal_3d.png', fallback: '🥇' },
  'heart-hands': { path: 'Heart hands/Default/3D/heart_hands_3d_default.png', fallback: '🫶' },
  'chart-up': { path: 'Chart increasing/3D/chart_increasing_3d.png', fallback: '📈' },
  bell: { path: 'Bell/3D/bell_3d.png', fallback: '🔔' },
  repeat: { path: 'Repeat button/3D/repeat_button_3d.png', fallback: '🔁' },
  seedling: { path: 'Seedling/3D/seedling_3d.png', fallback: '🌱' },
  weights: { path: 'Person lifting weights/Default/3D/person_lifting_weights_3d_default.png', fallback: '🏋️' },
  'open-book': { path: 'Open book/3D/open_book_3d.png', fallback: '📖' },
  joker: { path: 'Joker/3D/joker_3d.png', fallback: '🃏' },
  'no-phones': { path: 'No mobile phones/3D/no_mobile_phones_3d.png', fallback: '📵' },
  writing: { path: 'Writing hand/Default/3D/writing_hand_3d_default.png', fallback: '✍️' },
  meditate: { path: 'Person in lotus position/Default/3D/person_in_lotus_position_3d_default.png', fallback: '🧘' },
  salad: { path: 'Green salad/3D/green_salad_3d.png', fallback: '🥗' },
  sleep: { path: 'Sleeping face/3D/sleeping_face_3d.png', fallback: '😴' },
  headphones: { path: 'Headphone/3D/headphone_3d.png', fallback: '🎧' },
  walk: { path: 'Person walking/Default/3D/person_walking_3d_default.png', fallback: '🚶' },
  star: { path: 'Star/3D/star_3d.png', fallback: '⭐' },
  sunrise: { path: 'Sunrise/3D/sunrise_3d.png', fallback: '🌅' },
  puzzle: { path: 'Puzzle piece/3D/puzzle_piece_3d.png', fallback: '🧩' },
  package: { path: 'Package/3D/package_3d.png', fallback: '📦' },
  swords: { path: 'Crossed swords/3D/crossed_swords_3d.png', fallback: '⚔️' },
  'pink-heart': { path: 'Pink heart/3D/pink_heart_3d.png', fallback: '🩷' },
  briefcase: { path: 'Briefcase/3D/briefcase_3d.png', fallback: '💼' },
  pushpin: { path: 'Pushpin/3D/pushpin_3d.png', fallback: '📌' },
  brain: { path: 'Brain/3D/brain_3d.png', fallback: '🧠' },
  mic: { path: 'Studio microphone/3D/studio_microphone_3d.png', fallback: '🎤' },
  mailbox: { path: 'Open mailbox with raised flag/3D/open_mailbox_with_raised_flag_3d.png', fallback: '📬' },
  gear: { path: 'Gear/3D/gear_3d.png', fallback: '⚙️' },
  globe: { path: 'Globe showing americas/3D/globe_showing_americas_3d.png', fallback: '🌍' },
  grad: { path: 'Graduation cap/3D/graduation_cap_3d.png', fallback: '🎓' },
  dove: { path: 'Dove/3D/dove_3d.png', fallback: '🕊️' },
  candle: { path: 'Candle/3D/candle_3d.png', fallback: '🕯️' },
  sun: { path: 'Sun/3D/sun_3d.png', fallback: '☀️' },
  climb: { path: 'Person climbing/Default/3D/person_climbing_3d_default.png', fallback: '🧗' },
  gift: { path: 'Wrapped gift/3D/wrapped_gift_3d.png', fallback: '🎁' },
  house: { path: 'House/3D/house_3d.png', fallback: '🏠' },
  'test-tube': { path: 'Test tube/3D/test_tube_3d.png', fallback: '🧪' },
  zzz: { path: 'Zzz/3D/zzz_3d.png', fallback: '💤' },
  page: { path: 'Page facing up/3D/page_facing_up_3d.png', fallback: '📄' },
  picture: { path: 'Framed picture/3D/framed_picture_3d.png', fallback: '🖼️' },
  'yellow-heart': { path: 'Yellow heart/3D/yellow_heart_3d.png', fallback: '💛' },
  sos: { path: 'Sos button/3D/sos_button_3d.png', fallback: '🆘' },
  bulb: { path: 'Light bulb/3D/light_bulb_3d.png', fallback: '💡' },
  hug: { path: 'People hugging/3D/people_hugging_3d.png', fallback: '🫂' },
  cry: { path: 'Loudly crying face/3D/loudly_crying_face_3d.png', fallback: '😭' },
  moon: { path: 'Crescent moon/3D/crescent_moon_3d.png', fallback: '🌙' },
  elephant: { path: 'Elephant/3D/elephant_3d.png', fallback: '🐘' },
  fog: { path: 'Fog/3D/fog_3d.png', fallback: '🌫️' },
  yawn: { path: 'Yawning face/3D/yawning_face_3d.png', fallback: '🥱' },
  thought: { path: 'Thought balloon/3D/thought_balloon_3d.png', fallback: '💭' },
  thinking: { path: 'Thinking face/3D/thinking_face_3d.png', fallback: '🤔' },
  folder: { path: 'Open file folder/3D/open_file_folder_3d.png', fallback: '📂' },
  question: { path: 'Red question mark/3D/red_question_mark_3d.png', fallback: '❓' },
  downcast: { path: 'Downcast face with sweat/3D/downcast_face_with_sweat_3d.png', fallback: '😓' },
  'thumbs-up': { path: 'Thumbs up/Default/3D/thumbs_up_3d_default.png', fallback: '👍' },
  siren: { path: 'Police car light/3D/police_car_light_3d.png', fallback: '🚨' },
  ice: { path: 'Ice/3D/ice_3d.png', fallback: '🧊' },
  crown: { path: 'Crown/3D/crown_3d.png', fallback: '👑' },
  owl: { path: 'Owl/3D/owl_3d.png', fallback: '🦉' },
  'fire-engine': { path: 'Fire engine/3D/fire_engine_3d.png', fallback: '🚒' },
  'world-map': { path: 'World map/3D/world_map_3d.png', fallback: '🗺️' },
  'phone-arrow': { path: 'Mobile phone with arrow/3D/mobile_phone_with_arrow_3d.png', fallback: '📲' },
  bust: { path: 'Bust in silhouette/3D/bust_in_silhouette_3d.png', fallback: '👤' },
  'purple-heart': { path: 'Purple heart/3D/purple_heart_3d.png', fallback: '💜' },
  sunset: { path: 'Sunset/3D/sunset_3d.png', fallback: '🌇' },
  'pause-button': { path: 'Pause button/3D/pause_button_3d.png', fallback: '⏸️' },
  'rain-cloud': { path: 'Cloud with rain/3D/cloud_with_rain_3d.png', fallback: '🌧️' },
  'sun-cloud': { path: 'Sun behind small cloud/3D/sun_behind_small_cloud_3d.png', fallback: '🌤️' },
  phone: { path: 'Telephone receiver/3D/telephone_receiver_3d.png', fallback: '📞' },
  shield: { path: 'Shield/3D/shield_3d.png', fallback: '🛡️' },
  persevering: { path: 'Persevering face/3D/persevering_face_3d.png', fallback: '😣' },
  neutral: { path: 'Neutral face/3D/neutral_face_3d.png', fallback: '😐' },
  smile: { path: 'Slightly smiling face/3D/slightly_smiling_face_3d.png', fallback: '🙂' },
  grin: { path: 'Grinning face with smiling eyes/3D/grinning_face_with_smiling_eyes_3d.png', fallback: '😄' },
  speaker: { path: 'Speaker high volume/3D/speaker_high_volume_3d.png', fallback: '🔊' },
  wind: { path: 'Wind face/3D/wind_face_3d.png', fallback: '🌬️' },
} as const;

export type EmojiName = keyof typeof FLUENT_EMOJIS;

const CHAR_TO_NAME: Record<string, EmojiName> = {};
(Object.keys(FLUENT_EMOJIS) as EmojiName[]).forEach((key) => {
  const ch = FLUENT_EMOJIS[key].fallback;
  CHAR_TO_NAME[ch] = key;
  CHAR_TO_NAME[ch.replace(/\uFE0F/g, '')] = key;
});

interface EmojiProps {
  name?: EmojiName;
  emoji?: string;
  size?: number;
  className?: string;
  label?: string;
}

export const Emoji: React.FC<EmojiProps> = ({
  name,
  emoji,
  size = 20,
  className = '',
  label,
}) => {
  const [failed, setFailed] = useState(false);

  const resolvedKey: EmojiName | undefined =
    name ??
    (emoji ? CHAR_TO_NAME[emoji] ?? CHAR_TO_NAME[emoji.replace(/\uFE0F/g, '')] : undefined);

  const spec = resolvedKey ? FLUENT_EMOJIS[resolvedKey] : undefined;
  const fallbackChar = spec?.fallback ?? emoji ?? '✨';
  const src = spec ? `${CDN_BASE}${spec.path.split('/').map(encodeURIComponent).join('/')}` : null;

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <span
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        style={{
          width: size,
          height: size,
          fontSize: Math.max(12, Math.round(size * 0.85)),
          lineHeight: 1,
        }}
        className={`inline-flex items-center justify-center align-middle select-none shrink-0 ${className}`}
      >
        {fallbackChar}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      style={{ width: size, height: size }}
      className={`inline-block align-middle object-contain select-none shrink-0 ${className}`}
    />
  );
};
