import type { HypeContextTag, HypePackId, TaskFont } from '../../types';

export type QuoteCardCategory = 'study' | 'discipline' | 'self-love' | 'career' | 'rest';

export type QuoteCardTemplateId =
  | 'kraft-sparkle'
  | 'grass-motion'
  | 'washi-note'
  | 'dark-academia'
  | 'y2k-chrome'
  | 'pastel-aura'
  | 'polaroid-aura'
  | 'newspaper-ransom'
  | 'noir-highlight'
  | 'cork-sticky'
  | 'sunset-stripes'
  | 'notebook-liner';

export interface QuoteCardTemplateMeta {
  id: QuoteCardTemplateId;
  name: string;
  tagline: string;
  font: TaskFont;
  secondaryFont?: TaskFont;
  saveBgHex: string;
  saveTextColor: string;
  aspect: 'tall' | 'portrait' | 'square';
}

export interface QuoteCardItem {
  id: string;
  text: string;
  smallLead?: string;
  highlightWord?: string;
  category: QuoteCardCategory;
  defaultTemplate: QuoteCardTemplateId;
}

export const QUOTE_CARD_CATEGORIES: { id: 'all' | QuoteCardCategory; label: string }[] = [
  { id: 'all', label: 'all' },
  { id: 'study', label: 'study' },
  { id: 'discipline', label: 'discipline' },
  { id: 'self-love', label: 'self-love' },
  { id: 'career', label: 'career' },
  { id: 'rest', label: 'rest' },
];

export const QUOTE_CARD_TEMPLATES: QuoteCardTemplateMeta[] = [
  {
    id: 'kraft-sparkle',
    name: 'kraft & sparkles',
    tagline: 'textured kraft paper + dark forest serif',
    font: 'Playfair Display',
    saveBgHex: '#FEFFAF',
    saveTextColor: '#3F292B',
    aspect: 'tall',
  },
  {
    id: 'grass-motion',
    name: 'emerald motion',
    tagline: 'blurred meadow gradient + butter yellow type',
    font: 'Bricolage Grotesque',
    secondaryFont: 'Poppins',
    saveBgHex: '#004F49',
    saveTextColor: '#FFFDD0',
    aspect: 'portrait',
  },
  {
    id: 'washi-note',
    name: 'washi tape memo',
    tagline: 'cream paper + handwritten ink + washi tape',
    font: 'Caveat',
    saveBgHex: '#FFFDD0',
    saveTextColor: '#3F292B',
    aspect: 'square',
  },
  {
    id: 'dark-academia',
    name: 'dark academia',
    tagline: 'espresso velvet + antique gold serif',
    font: 'DM Serif Display',
    saveBgHex: '#670626',
    saveTextColor: '#FFFDD0',
    aspect: 'tall',
  },
  {
    id: 'y2k-chrome',
    name: 'y2k chrome',
    tagline: 'metallic lilac-silver + bubble display',
    font: 'Righteous',
    saveBgHex: '#CDBDFF',
    saveTextColor: '#3F292B',
    aspect: 'portrait',
  },
  {
    id: 'pastel-aura',
    name: 'pastel aura',
    tagline: 'soft dreamy gradient + clean sans',
    font: 'Poppins',
    saveBgHex: '#FFBDC5',
    saveTextColor: '#3F292B',
    aspect: 'square',
  },
  {
    id: 'polaroid-aura',
    name: 'polaroid blur',
    tagline: 'classic film border + abstract colour bloom',
    font: 'Patrick Hand',
    saveBgHex: '#FFFDD0',
    saveTextColor: '#3F292B',
    aspect: 'tall',
  },
  {
    id: 'newspaper-ransom',
    name: 'cutout zine',
    tagline: 'newsprint grid + mixed cutout letters',
    font: 'Space Mono',
    secondaryFont: 'Archivo Black',
    saveBgHex: '#F4A2D0',
    saveTextColor: '#3F292B',
    aspect: 'portrait',
  },
  {
    id: 'noir-highlight',
    name: 'noir highlight',
    tagline: 'minimalist midnight + glowing key word',
    font: 'Syne',
    saveBgHex: '#66023C',
    saveTextColor: '#FFFDD0',
    aspect: 'square',
  },
  {
    id: 'cork-sticky',
    name: 'corkboard sticky',
    tagline: 'pinned sticky note on warm corkboard',
    font: 'Indie Flower',
    saveBgHex: '#FEFFAF',
    saveTextColor: '#3F292B',
    aspect: 'portrait',
  },
  {
    id: 'sunset-stripes',
    name: 'retro sunset',
    tagline: '70s warm stripes + bold groovy type',
    font: 'Fraunces',
    saveBgHex: '#FFBDC5',
    saveTextColor: '#3F292B',
    aspect: 'tall',
  },
  {
    id: 'notebook-liner',
    name: 'study notebook',
    tagline: 'ruled notebook sheet + marker underline',
    font: 'Kalam',
    saveBgHex: '#9ABCD7',
    saveTextColor: '#3F292B',
    aspect: 'portrait',
  },
];

export const QUOTE_CARD_CATALOG: QuoteCardItem[] = [
  // STUDY (13)
  {
    id: 'st-01',
    smallLead: 'friendly reminder:',
    text: 'you only need one messy page to break the blank-screen curse.',
    highlightWord: 'one',
    category: 'study',
    defaultTemplate: 'kraft-sparkle',
  },
  {
    id: 'st-02',
    smallLead: 'tonight’s rule:',
    text: 'romanticize the library desk before you open the textbook.',
    highlightWord: 'romanticize',
    category: 'study',
    defaultTemplate: 'dark-academia',
  },
  {
    id: 'st-03',
    smallLead: 'remember:',
    text: 'twenty honest minutes beats four hours of staring at tabs.',
    highlightWord: 'twenty',
    category: 'study',
    defaultTemplate: 'grass-motion',
  },
  {
    id: 'st-04',
    smallLead: 'note to self:',
    text: 'future you in that exam seat is cheering for this exact study rep.',
    highlightWord: 'cheering',
    category: 'study',
    defaultTemplate: 'notebook-liner',
  },
  {
    id: 'st-05',
    smallLead: 'plot twist:',
    text: 'confusion is literally just your brain downloading new RAM.',
    highlightWord: 'downloading',
    category: 'study',
    defaultTemplate: 'y2k-chrome',
  },
  {
    id: 'st-06',
    smallLead: 'low-key truth:',
    text: 'done at 85% and turned in always beats 100% still sitting in drafts.',
    highlightWord: 'turned',
    category: 'study',
    defaultTemplate: 'cork-sticky',
  },
  {
    id: 'st-07',
    smallLead: 'locked in:',
    text: 'phone face-down, playlist on, one chapter at a time.',
    highlightWord: 'one',
    category: 'study',
    defaultTemplate: 'noir-highlight',
  },
  {
    id: 'st-08',
    smallLead: 'syllabus energy:',
    text: 'every ugly practice problem now is free aura during finals week.',
    highlightWord: 'aura',
    category: 'study',
    defaultTemplate: 'newspaper-ransom',
  },
  {
    id: 'st-09',
    smallLead: 'quietly winning:',
    text: 'you do not have to master the whole semester before dinner.',
    highlightWord: 'today',
    category: 'study',
    defaultTemplate: 'washi-note',
  },
  {
    id: 'st-10',
    smallLead: 'keep going:',
    text: 'your curiosity is sharper than any imposter voice in the lecture hall.',
    highlightWord: 'sharper',
    category: 'study',
    defaultTemplate: 'pastel-aura',
  },
  {
    id: 'st-11',
    smallLead: 'real talk:',
    text: 'skimming twice feels calm; testing yourself once actually sticks.',
    highlightWord: 'sticks',
    category: 'study',
    defaultTemplate: 'sunset-stripes',
  },
  {
    id: 'st-12',
    smallLead: 'mini checkpoint:',
    text: 'close seven tabs, keep the one assignment, breathe, begin.',
    highlightWord: 'begin',
    category: 'study',
    defaultTemplate: 'polaroid-aura',
  },
  {
    id: 'st-13',
    smallLead: 'academic arc:',
    text: 'small daily notes turn midterm panic into mild inconvenience.',
    highlightWord: 'daily',
    category: 'study',
    defaultTemplate: 'kraft-sparkle',
  },

  // DISCIPLINE (13)
  {
    id: 'di-01',
    smallLead: 'daily standard:',
    text: 'keep the promise you made before scrolling stole your morning.',
    highlightWord: 'promise',
    category: 'discipline',
    defaultTemplate: 'noir-highlight',
  },
  {
    id: 'di-02',
    smallLead: 'zero drama:',
    text: 'do the five-minute version first; momentum will handle minute six.',
    highlightWord: 'momentum',
    category: 'discipline',
    defaultTemplate: 'grass-motion',
  },
  {
    id: 'di-03',
    smallLead: 'check-in:',
    text: 'boredom is just the doorway right before focus finally clicks.',
    highlightWord: 'clicks',
    category: 'discipline',
    defaultTemplate: 'newspaper-ransom',
  },
  {
    id: 'di-04',
    smallLead: 'unfiltered:',
    text: 'waiting to feel inspired is how Tuesday turns into Sunday night.',
    highlightWord: 'start',
    category: 'discipline',
    defaultTemplate: 'cork-sticky',
  },
  {
    id: 'di-05',
    smallLead: 'steady energy:',
    text: 'consistency looks boring on camera and unstoppable in real life.',
    highlightWord: 'unstoppable',
    category: 'discipline',
    defaultTemplate: 'dark-academia',
  },
  {
    id: 'di-06',
    smallLead: 'two-minute rule:',
    text: 'start before your brain invents twelve cute excuses.',
    highlightWord: 'before',
    category: 'discipline',
    defaultTemplate: 'y2k-chrome',
  },
  {
    id: 'di-07',
    smallLead: 'reminder:',
    text: 'future you wants peace, not an adrenaline sprint at 11:58 pm.',
    highlightWord: 'peace',
    category: 'discipline',
    defaultTemplate: 'sunset-stripes',
  },
  {
    id: 'di-08',
    smallLead: 'quiet flex:',
    text: 'showing up on low-battery days is literally how confidence is minted.',
    highlightWord: 'confidence',
    category: 'discipline',
    defaultTemplate: 'washi-note',
  },
  {
    id: 'di-09',
    smallLead: 'lock in:',
    text: 'you are always one honest timer away from changing your mood.',
    highlightWord: 'timer',
    category: 'discipline',
    defaultTemplate: 'notebook-liner',
  },
  {
    id: 'di-10',
    smallLead: 'mindset shift:',
    text: 'stop negotiating with the snooze button; negotiate with your goals.',
    highlightWord: 'goals',
    category: 'discipline',
    defaultTemplate: 'kraft-sparkle',
  },
  {
    id: 'di-11',
    smallLead: 'habit truth:',
    text: 'missed once is human; showing up next time is your superpower.',
    highlightWord: 'superpower',
    category: 'discipline',
    defaultTemplate: 'polaroid-aura',
  },
  {
    id: 'di-12',
    smallLead: 'real momentum:',
    text: 'protect the first 30 minutes of your day like it pays tuition.',
    highlightWord: 'protect',
    category: 'discipline',
    defaultTemplate: 'pastel-aura',
  },
  {
    id: 'di-13',
    smallLead: 'stay sharp:',
    text: 'action shrinks the monster that overthinking keeps feeding.',
    highlightWord: 'shrinks',
    category: 'discipline',
    defaultTemplate: 'noir-highlight',
  },

  // SELF-LOVE (13)
  {
    id: 'sl-01',
    smallLead: 'gentle note:',
    text: 'your worth is not graded on a curve against strangers online.',
    highlightWord: 'worth',
    category: 'self-love',
    defaultTemplate: 'pastel-aura',
  },
  {
    id: 'sl-02',
    smallLead: 'soft reminder:',
    text: 'unclench your shoulders, sip some water, and speak kindly to you.',
    highlightWord: 'kindly',
    category: 'self-love',
    defaultTemplate: 'washi-note',
  },
  {
    id: 'sl-03',
    smallLead: 'still proud:',
    text: 'surviving a heavy week counts as progress even without a trophy.',
    highlightWord: 'counts',
    category: 'self-love',
    defaultTemplate: 'polaroid-aura',
  },
  {
    id: 'sl-04',
    smallLead: 'note to self:',
    text: 'you are allowed to outgrow habits that used to keep you safe.',
    highlightWord: 'allowed',
    category: 'self-love',
    defaultTemplate: 'kraft-sparkle',
  },
  {
    id: 'sl-05',
    smallLead: 'main character:',
    text: 'being a beginner does not make you behind — it makes you brave.',
    highlightWord: 'brave',
    category: 'self-love',
    defaultTemplate: 'sunset-stripes',
  },
  {
    id: 'sl-06',
    smallLead: 'breathe:',
    text: 'one rough morning cannot cancel months of quiet character growth.',
    highlightWord: 'growth',
    category: 'self-love',
    defaultTemplate: 'grass-motion',
  },
  {
    id: 'sl-07',
    smallLead: 'heart check:',
    text: 'celebrate the tiny wins your perfectionism tries to skip past.',
    highlightWord: 'celebrate',
    category: 'self-love',
    defaultTemplate: 'cork-sticky',
  },
  {
    id: 'sl-08',
    smallLead: 'glow up:',
    text: 'self-respect is closing the app when it starts draining your peace.',
    highlightWord: 'peace',
    category: 'self-love',
    defaultTemplate: 'y2k-chrome',
  },
  {
    id: 'sl-09',
    smallLead: 'remember this:',
    text: 'you are not lazy when you are overwhelmed; you just need smaller steps.',
    highlightWord: 'smaller',
    category: 'self-love',
    defaultTemplate: 'notebook-liner',
  },
  {
    id: 'sl-10',
    smallLead: 'dear you:',
    text: 'never shrink your excitement just to look chill in the room.',
    highlightWord: 'never',
    category: 'self-love',
    defaultTemplate: 'noir-highlight',
  },
  {
    id: 'sl-11',
    smallLead: 'real glow:',
    text: 'becoming someone you trust starts with cheering for your own effort.',
    highlightWord: 'trust',
    category: 'self-love',
    defaultTemplate: 'dark-academia',
  },
  {
    id: 'sl-12',
    smallLead: 'softly:',
    text: 'you deserve the exact patience you hand out to your best friends.',
    highlightWord: 'patience',
    category: 'self-love',
    defaultTemplate: 'newspaper-ransom',
  },
  {
    id: 'sl-13',
    smallLead: 'always:',
    text: 'healing and hustling can hold hands without rushing your pace.',
    highlightWord: 'pace',
    category: 'self-love',
    defaultTemplate: 'pastel-aura',
  },

  // CAREER (13)
  {
    id: 'ca-01',
    smallLead: 'bold move:',
    text: 'apply anyway — let their hiring team be the ones to decide.',
    highlightWord: 'apply',
    category: 'career',
    defaultTemplate: 'noir-highlight',
  },
  {
    id: 'ca-02',
    smallLead: 'builder era:',
    text: 'a messy shipped project teaches more than ten spotless tutorial tabs.',
    highlightWord: 'shipped',
    category: 'career',
    defaultTemplate: 'newspaper-ransom',
  },
  {
    id: 'ca-03',
    smallLead: 'career note:',
    text: 'every resume you admire started with someone figuring out bullet points.',
    highlightWord: 'started',
    category: 'career',
    defaultTemplate: 'dark-academia',
  },
  {
    id: 'ca-04',
    smallLead: 'networking:',
    text: 'send the polite DM; most seniors genuinely love helping curious students.',
    highlightWord: 'curious',
    category: 'career',
    defaultTemplate: 'cork-sticky',
  },
  {
    id: 'ca-05',
    smallLead: 'skill stack:',
    text: 'thirty minutes of building daily makes your portfolio loud by graduation.',
    highlightWord: 'loud',
    category: 'career',
    defaultTemplate: 'y2k-chrome',
  },
  {
    id: 'ca-06',
    smallLead: 'rejection proof:',
    text: 'one yes erases twenty ghosted emails, so keep sending.',
    highlightWord: 'yes',
    category: 'career',
    defaultTemplate: 'sunset-stripes',
  },
  {
    id: 'ca-07',
    smallLead: 'interview prep:',
    text: 'explain your weird project with passion; energy travels through screens.',
    highlightWord: 'passion',
    category: 'career',
    defaultTemplate: 'grass-motion',
  },
  {
    id: 'ca-08',
    smallLead: 'long game:',
    text: 'your side quests in college often turn into your sharpest career edge.',
    highlightWord: 'edge',
    category: 'career',
    defaultTemplate: 'kraft-sparkle',
  },
  {
    id: 'ca-09',
    smallLead: 'daily rep:',
    text: 'do not wait to feel senior before you start shipping real work.',
    highlightWord: 'real',
    category: 'career',
    defaultTemplate: 'notebook-liner',
  },
  {
    id: 'ca-10',
    smallLead: 'future CV:',
    text: 'every awkward first draft is rent paid toward mastery.',
    highlightWord: 'mastery',
    category: 'career',
    defaultTemplate: 'washi-note',
  },
  {
    id: 'ca-11',
    smallLead: 'dream role:',
    text: 'curate proof of your curiosity, not just a list of buzzwords.',
    highlightWord: 'proof',
    category: 'career',
    defaultTemplate: 'polaroid-aura',
  },
  {
    id: 'ca-12',
    smallLead: 'keep shipping:',
    text: 'you are one brave cold email away from a wild summer.',
    highlightWord: 'brave',
    category: 'career',
    defaultTemplate: 'pastel-aura',
  },
  {
    id: 'ca-13',
    smallLead: 'founder brain:',
    text: 'learn in public, stay humble, and ask the question nobody else asks.',
    highlightWord: 'ask',
    category: 'career',
    defaultTemplate: 'noir-highlight',
  },

  // REST (13)
  {
    id: 're-01',
    smallLead: 'permission slip:',
    text: 'logging off before burnout hits is elite time management.',
    highlightWord: 'elite',
    category: 'rest',
    defaultTemplate: 'washi-note',
  },
  {
    id: 're-02',
    smallLead: 'night routine:',
    text: 'your laptop will still exist tomorrow; your sleep cannot be downloaded.',
    highlightWord: 'sleep',
    category: 'rest',
    defaultTemplate: 'grass-motion',
  },
  {
    id: 're-03',
    smallLead: 'touch grass:',
    text: 'a twenty-minute walk fixes half the spirals a screen convinced you were real.',
    highlightWord: 'walk',
    category: 'rest',
    defaultTemplate: 'polaroid-aura',
  },
  {
    id: 're-04',
    smallLead: 'sunday reset:',
    text: 'rest is not quitting; it is refuelling so Monday does not break you.',
    highlightWord: 'refuelling',
    category: 'rest',
    defaultTemplate: 'sunset-stripes',
  },
  {
    id: 're-05',
    smallLead: 'slow mode:',
    text: 'you are a human student, not a browser tab forced to run 24/7.',
    highlightWord: 'human',
    category: 'rest',
    defaultTemplate: 'pastel-aura',
  },
  {
    id: 're-06',
    smallLead: 'guilt-free:',
    text: 'enjoy your coffee without turning the whole break into a checklist.',
    highlightWord: 'enjoy',
    category: 'rest',
    defaultTemplate: 'kraft-sparkle',
  },
  {
    id: 're-07',
    smallLead: 'nervous system:',
    text: 'deep breaths count as productivity when your brain feels overcooked.',
    highlightWord: 'breaths',
    category: 'rest',
    defaultTemplate: 'cork-sticky',
  },
  {
    id: 're-08',
    smallLead: 'evening boundary:',
    text: 'stop grading your relaxation on whether it felt “optimized.”',
    highlightWord: 'relaxation',
    category: 'rest',
    defaultTemplate: 'dark-academia',
  },
  {
    id: 're-09',
    smallLead: 'recharge:',
    text: 'silence your group chats for an hour and let your own thoughts breathe.',
    highlightWord: 'breathe',
    category: 'rest',
    defaultTemplate: 'notebook-liner',
  },
  {
    id: 're-10',
    smallLead: 'cozy reminder:',
    text: 'napping after an exam week is literally academic recovery science.',
    highlightWord: 'recovery',
    category: 'rest',
    defaultTemplate: 'y2k-chrome',
  },
  {
    id: 're-11',
    smallLead: 'offline hours:',
    text: 'not every quiet evening needs a side hustle.',
    highlightWord: 'quiet',
    category: 'rest',
    defaultTemplate: 'noir-highlight',
  },
  {
    id: 're-12',
    smallLead: 'body check:',
    text: 'stretch your neck, step outside for sky, and come back lighter.',
    highlightWord: 'lighter',
    category: 'rest',
    defaultTemplate: 'newspaper-ransom',
  },
  {
    id: 're-13',
    smallLead: 'peace first:',
    text: 'protecting your rest today makes tomorrow’s focus feel effortless.',
    highlightWord: 'effortless',
    category: 'rest',
    defaultTemplate: 'grass-motion',
  },
];

export function mapQuoteCategoryToHype(category: QuoteCardCategory): {
  pack: HypePackId;
  collection: string;
  contextTag: HypeContextTag;
} {
  switch (category) {
    case 'study':
      return { pack: 'exam_grind', collection: 'before exams', contextTag: 'exam' };
    case 'discipline':
      return { pack: 'discipline', collection: 'lock in', contextTag: 'streak' };
    case 'self-love':
      return { pack: 'self_love', collection: 'for bad days', contextTag: 'bad_day' };
    case 'career':
      return { pack: 'career', collection: 'lock in', contextTag: 'daily' };
    case 'rest':
      return { pack: 'self_love', collection: 'for bad days', contextTag: 'bad_day' };
  }
}
