import React from 'react';
import type {
  PetAccessoryId,
  PetEvolutionStage,
  PetMood,
  PetPose,
  PetProp,
  PetSpeciesId,
} from '../../types';
import { getEvolutionMeta, getPetSpeciesMeta, isHeroSpecies } from './petCatalog';
import { HERO_ART } from './heroArt';

export interface PetSvgProps {
  species: PetSpeciesId;
  accessory?: PetAccessoryId;
  mood?: PetMood;
  pose?: PetPose;
  prop?: PetProp;
  evolution?: PetEvolutionStage;
  signText?: string;
  facing?: 'left' | 'right';
  size?: number;
  animate?: boolean;
  className?: string;
}

const INK = '#3F292B';

const EyesAndMouth: React.FC<{
  mood?: PetMood;
  y?: number;
  spread?: number;
  nose?: 'dot' | 'beak' | 'snout';
}> = ({ mood = 'cozy', y = 55, spread = 13, nose = 'dot' }) => (
  <g>
    <ellipse cx={70 - spread - 6} cy={y + 7} rx={5.2} ry={3} fill="#F4A2D0" opacity={0.78} />
    <ellipse cx={70 + spread + 6} cy={y + 7} rx={5.2} ry={3} fill="#F4A2D0" opacity={0.78} />

    <g className="pet-eyes">
      {mood === 'sleepy' ? (
        <>
          <path
            d={`M ${70 - spread - 4} ${y} Q ${70 - spread} ${y + 4} ${70 - spread + 4} ${y}`}
            stroke={INK}
            strokeWidth="2.8"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={`M ${70 + spread - 4} ${y} Q ${70 + spread} ${y + 4} ${70 + spread + 4} ${y}`}
            stroke={INK}
            strokeWidth="2.8"
            fill="none"
            strokeLinecap="round"
          />
        </>
      ) : mood === 'happy' || mood === 'cheering' ? (
        <>
          <path
            d={`M ${70 - spread - 4} ${y + 1} Q ${70 - spread} ${y - 5} ${70 - spread + 4} ${y + 1}`}
            stroke={INK}
            strokeWidth="2.8"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={`M ${70 + spread - 4} ${y + 1} Q ${70 + spread} ${y - 5} ${70 + spread + 4} ${y + 1}`}
            stroke={INK}
            strokeWidth="2.8"
            fill="none"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle cx={70 - spread} cy={y} r={3.9} fill={INK} />
          <circle cx={70 + spread} cy={y} r={3.9} fill={INK} />
          <circle cx={70 - spread - 1.2} cy={y - 1.4} r={1.35} fill="#FFFDD0" />
          <circle cx={70 + spread - 1.2} cy={y - 1.4} r={1.35} fill="#FFFDD0" />
        </>
      )}
    </g>

    {nose === 'beak' ? (
      <polygon
        points={`66,${y + 4} 74,${y + 4} 70,${y + 10}`}
        fill="#F4A261"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    ) : nose === 'snout' ? (
      <g>
        <ellipse cx={70} cy={y + 6} rx={7} ry={4.3} fill="#FFFDD0" stroke={INK} strokeWidth="2" />
        <circle cx={70} cy={y + 4.5} r={2} fill={INK} />
      </g>
    ) : (
      <path
        d={`M 65 ${y + 7} Q 67.5 ${y + 10.5} 70 ${y + 7} Q 72.5 ${y + 10.5} 75 ${y + 7}`}
        stroke={INK}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
    )}
  </g>
);

const AccessoryLayer: React.FC<{ accessory: PetAccessoryId }> = ({ accessory }) => {
  switch (accessory) {
    case 'tiny_grad_cap':
      return (
        <g>
          <polygon
            points="70,10 98,20 70,30 42,20"
            fill="#3F292B"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="57" y="23" width="26" height="8" rx="3" fill="#670626" stroke={INK} strokeWidth="2.2" />
          <line x1="94" y1="21" x2="96" y2="36" stroke="#FEFFAF" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="96" cy="37" r="3" fill="#FEFFAF" stroke={INK} strokeWidth="1.5" />
        </g>
      );
    case 'cozy_scarf':
      return (
        <g>
          <rect x="44" y="79" width="52" height="12" rx="6" fill="#670626" stroke={INK} strokeWidth="2.5" />
          <path d="M 77 87 L 88 106 L 76 108 L 69 89 Z" fill="#670626" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="48" y1="85" x2="92" y2="85" stroke="#FEFFAF" strokeWidth="2" strokeDasharray="5 4" />
        </g>
      );
    case 'round_glasses':
      return (
        <g>
          <circle cx="56" cy="55" r="10.2" fill="rgba(255,253,208,0.22)" stroke={INK} strokeWidth="2.5" />
          <circle cx="84" cy="55" r="10.2" fill="rgba(255,253,208,0.22)" stroke={INK} strokeWidth="2.5" />
          <line x1="66.2" y1="55" x2="73.8" y2="55" stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case 'sun_shades':
      return (
        <g>
          <rect x="44" y="47" width="22" height="14" rx="5" fill="#1F1F24" stroke={INK} strokeWidth="2.4" />
          <rect x="74" y="47" width="22" height="14" rx="5" fill="#1F1F24" stroke={INK} strokeWidth="2.4" />
          <line x1="66" y1="52" x2="74" y2="52" stroke={INK} strokeWidth="2.6" />
          <line x1="49" y1="51" x2="55" y2="51" stroke="#FFFDD0" strokeWidth="2" strokeLinecap="round" />
          <line x1="79" y1="51" x2="85" y2="51" stroke="#FFFDD0" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'headband':
      return (
        <g>
          <path d="M 40 39 Q 70 26 100 39" fill="none" stroke="#F4A2D0" strokeWidth="7" strokeLinecap="round" />
          <path d="M 40 39 Q 70 26 100 39" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="88" cy="32" r="5" fill="#FEFFAF" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 'bow_tie':
      return (
        <g>
          <polygon points="54,82 70,89 54,96" fill="#CDBDFF" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="86,82 70,89 86,96" fill="#CDBDFF" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <circle cx="70" cy="89" r="4.5" fill="#FEFFAF" stroke={INK} strokeWidth="2.2" />
        </g>
      );
    case 'star_crown':
      return (
        <g>
          <polygon points="50,28 56,12 65,21 70,8 75,21 84,12 90,28" fill="#FEFFAF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="70" cy="21" r="2.8" fill="#670626" />
        </g>
      );
    case 'wizard_hat':
      return (
        <g>
          <ellipse cx="70" cy="29" rx="32" ry="6" fill="#4A2574" stroke={INK} strokeWidth="2.4" />
          <polygon points="52,28 72,4 88,28" fill="#66023C" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="71" cy="17" r="3" fill="#FEFFAF" />
        </g>
      );
    case 'headphones':
      return (
        <g>
          <path d="M 34 56 C 34 21, 106 21, 106 56" fill="none" stroke="#004F49" strokeWidth="5.2" strokeLinecap="round" />
          <rect x="29" y="49" width="11" height="20" rx="5" fill="#004F49" stroke={INK} strokeWidth="2.4" />
          <rect x="100" y="49" width="11" height="20" rx="5" fill="#004F49" stroke={INK} strokeWidth="2.4" />
          <circle cx="34.5" cy="59" r="2.5" fill="#FEFFAF" />
          <circle cx="105.5" cy="59" r="2.5" fill="#FEFFAF" />
        </g>
      );
    case 'exam_armour':
      return (
        <g>
          {/* Knight helmet plume + chest breastplate */}
          <path d="M 54 27 Q 70 15 86 27 L 82 33 L 58 33 Z" fill="#9ABCD7" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="70,8 75,18 65,18" fill="#670626" stroke={INK} strokeWidth="1.8" />
          <rect x="52" y="85" width="36" height="20" rx="8" fill="#9ABCD7" stroke={INK} strokeWidth="2.4" />
          <path d="M 70 89 L 76 93 L 74 101 L 70 103 L 66 101 L 64 93 Z" fill="#FEFFAF" stroke={INK} strokeWidth="1.8" />
        </g>
      );
    default:
      return null;
  }
};

const EvolutionBadgeLayer: React.FC<{ evolution: PetEvolutionStage }> = ({ evolution }) => {
  if (evolution === 'teen') {
    return (
      <g>
        {/* Small cheerful leaf sprout badge near collar */}
        <path d="M 70 28 C 70 20, 77 17, 79 22 C 76 26, 72 28, 70 28 Z" fill="#CAD183" stroke={INK} strokeWidth="1.9" />
      </g>
    );
  }
  if (evolution === 'grown_up') {
    return (
      <g>
        {/* Golden companion star crest */}
        <polygon
          points="70,81 72.5,86 78,86.5 74,90 75,95.5 70,92.8 65,95.5 66,90 62,86.5 67.5,86"
          fill="#FEFFAF"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </g>
    );
  }
  return null;
};

const PropLayer: React.FC<{ prop: PetProp; signText?: string }> = ({ prop, signText }) => {
  switch (prop) {
    case 'coffee':
      return (
        <g transform="translate(94, 86)">
          <path d="M 4 0 Q 2 -5 5 -9" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" opacity={0.6} />
          <path d="M 10 0 Q 8 -5 11 -9" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" opacity={0.6} />
          <rect x="0" y="3" width="16" height="16" rx="4" fill="#FFFDD0" stroke={INK} strokeWidth="2.3" />
          <path d="M 16 7 C 21 7, 21 15, 16 15" fill="none" stroke={INK} strokeWidth="2.3" />
          <rect x="2" y="5" width="12" height="4" rx="2" fill="#6B4423" />
        </g>
      );
    case 'water':
      return (
        <g transform="translate(95, 82)">
          <rect x="3" y="0" width="10" height="4" rx="1.5" fill="#004F49" stroke={INK} strokeWidth="1.8" />
          <rect x="1" y="4" width="14" height="20" rx="4" fill="#9ABCD7" stroke={INK} strokeWidth="2.3" />
          <rect x="3" y="10" width="10" height="8" rx="2" fill="#FFFDD0" opacity={0.8} />
        </g>
      );
    case 'desk_book':
      return (
        <g>
          {/* Tiny wooden study desk & open book in front */}
          <rect x="18" y="114" width="104" height="10" rx="4" fill="#E8B87D" stroke={INK} strokeWidth="2.5" />
          <rect x="26" y="124" width="8" height="14" rx="2" fill="#C69262" stroke={INK} strokeWidth="2.2" />
          <rect x="106" y="124" width="8" height="14" rx="2" fill="#C69262" stroke={INK} strokeWidth="2.2" />
          <path d="M 45 106 L 70 110 L 95 106 L 95 116 L 70 119 L 45 116 Z" fill="#FFFDD0" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="70" y1="110" x2="70" y2="119" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 'envelope':
      return (
        <g transform="translate(90, 82) rotate(-8)">
          <rect x="0" y="0" width="26" height="18" rx="3" fill="#FEFFAF" stroke={INK} strokeWidth="2.3" />
          <polyline points="1,2 13,11 25,2" fill="none" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        </g>
      );
    case 'done_basket':
      return (
        <g transform="translate(92, 92)">
          <path d="M 2 6 L 26 6 L 23 22 L 5 22 Z" fill="#CAD183" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <rect x="7" y="-2" width="14" height="9" rx="2" fill="#FFFDD0" stroke={INK} strokeWidth="2" />
          <path d="M 10 2 L 13 5 L 18 0" fill="none" stroke="#004F49" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    case 'watering_can':
      return (
        <g transform="translate(94, 88)">
          <rect x="6" y="5" width="16" height="13" rx="4" fill="#9ABCD7" stroke={INK} strokeWidth="2.2" />
          <path d="M 6 9 L -4 3 L -2 8 L 6 13" fill="#9ABCD7" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M 18 6 C 24 4, 24 16, 20 15" fill="none" stroke={INK} strokeWidth="2.2" />
        </g>
      );
    case 'sign':
      return (
        <g transform="translate(86, 46)">
          <line x1="16" y1="30" x2="16" y2="62" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <rect x="0" y="0" width="38" height="30" rx="7" fill="#FEFFAF" stroke={INK} strokeWidth="2.4" />
          <text
            x="19"
            y="19"
            textAnchor="middle"
            fontSize="10"
            fontWeight="800"
            fill={INK}
            fontFamily="sans-serif"
          >
            {signText ? signText.slice(0, 6) : 'note!'}
          </text>
        </g>
      );
    case 'umbrella':
      return (
        <g transform="translate(92, 34)">
          <line x1="16" y1="22" x2="16" y2="68" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M 16 68 C 16 74, 23 74, 23 68" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M -6 24 C -4 4, 36 4, 38 24 Q 27 19 16 24 Q 5 19 -6 24 Z" fill="#CDBDFF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      );
    case 'heart':
      return (
        <g transform="translate(92, 84)">
          <path
            d="M 12 20 C 12 20, 0 12, 0 5.5 C 0 2, 3 0, 6 0 C 8.5 0, 10.5 1.5, 12 3.5 C 13.5 1.5, 15.5 0, 18 0 C 21 0, 24 2, 24 5.5 C 24 12, 12 20, 12 20 Z"
            fill="#FFBDC5"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'armour':
      return (
        <g>
          {/* Knight shield + mini sword */}
          <g transform="translate(94, 78)">
            <path d="M 12 0 L 24 5 L 21 20 L 12 26 L 3 20 L 0 5 Z" fill="#9ABCD7" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M 12 6 L 12 20 M 6 12 L 18 12" stroke="#FEFFAF" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          <path d="M 54 27 Q 70 15 86 27 L 82 33 L 58 33 Z" fill="#9ABCD7" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
        </g>
      );
    case 'lamp_bed':
      return (
        <g transform="translate(92, 80)">
          <rect x="6" y="18" width="16" height="10" rx="3" fill="#670626" stroke={INK} strokeWidth="2.2" />
          <line x1="14" y1="10" x2="14" y2="18" stroke={INK} strokeWidth="2.4" />
          <path d="M 2 10 Q 14 -2 26 10 Z" fill="#CDBDFF" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </g>
      );
    default:
      return null;
  }
};

/**
 * A study hero (original character). The art is static SVG we made ourselves;
 * only the eyes change with the companion's mood. Drawn 6px higher so the
 * boots sit on the pets' ground shadow.
 */
const HeroFigure: React.FC<{ species: PetSpeciesId; mood?: PetMood }> = React.memo(function HeroFigure({ species, mood = 'cozy' }) {
  const art = HERO_ART[species];
  if (!art) return null;
  const eyeY = 54;
  let eyes: React.ReactNode = null;
  if (!art.visor) {
    if (mood === 'sleepy') {
      eyes = [57, 83].map((x) => (
        <path key={x} d={`M ${x - 4} ${eyeY} Q ${x} ${eyeY + 4} ${x + 4} ${eyeY}`} stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
      ));
    } else if (mood === 'happy' || mood === 'cheering' || (mood === 'cozy' && art.baseMood === 'happy')) {
      eyes = [57, 83].map((x) => (
        <path key={x} d={`M ${x - 4} ${eyeY + 1} Q ${x} ${eyeY - 5} ${x + 4} ${eyeY + 1}`} stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
      ));
    } else {
      eyes = (
        <>
          {[57, 83].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy={eyeY} rx={3.9} ry={4.4} fill={INK} />
              <circle cx={x - 1.2} cy={eyeY - 1.6} r={1.4} fill="#FFFDD0" />
            </g>
          ))}
          {art.baseMood === 'determined' && mood !== 'comforting' && (
            <>
              <path d={`M 51 ${eyeY - 8} L 62 ${eyeY - 5}`} stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
              <path d={`M 89 ${eyeY - 8} L 78 ${eyeY - 5}`} stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
            </>
          )}
        </>
      );
    }
  }
  return (
    // A nested <svg> gives the hero its own coordinate system, so each arm and
    // leg can turn around its shoulder / hip (set inline in the art) during tricks.
    <svg x={0} y={-6} width={140} height={150} viewBox="0 0 140 150" overflow="visible">
      <g className="pet-torso" dangerouslySetInnerHTML={{ __html: art.torso }} />
      <g className="pet-head">
        <g dangerouslySetInnerHTML={{ __html: art.headBefore }} />
        <g className="pet-eyes">{eyes}</g>
        <g dangerouslySetInnerHTML={{ __html: art.headAfter }} />
      </g>
    </svg>
  );
});

export const PetSvg: React.FC<PetSvgProps> = ({
  species,
  accessory = 'none',
  mood = 'cozy',
  pose = 'idle',
  prop = 'none',
  evolution = 'baby',
  signText,
  facing = 'right',
  size = 88,
  animate = true,
  className = '',
}) => {
  const meta = getPetSpeciesMeta(species);
  const evoMeta = getEvolutionMeta(evolution);

  const renderLimbs = (bodyColor: string, pawColor: string, style: 'standard' | 'flipper' | 'stubby' | 'float' = 'standard') => {
    if (style === 'float') {
      return (
        <>
          <g className="pet-arm-l">
            <ellipse cx="36" cy="88" rx="7.5" ry="5.5" fill={bodyColor} stroke={INK} strokeWidth="2.6" />
          </g>
          <g className="pet-arm-r">
            <ellipse cx="104" cy="88" rx="7.5" ry="5.5" fill={bodyColor} stroke={INK} strokeWidth="2.6" />
          </g>
        </>
      );
    }

    if (style === 'flipper') {
      return (
        <>
          <g className="pet-leg-l">
            <ellipse cx="56" cy="127" rx="10" ry="5.5" fill={pawColor} stroke={INK} strokeWidth="2.6" />
          </g>
          <g className="pet-leg-r">
            <ellipse cx="84" cy="127" rx="10" ry="5.5" fill={pawColor} stroke={INK} strokeWidth="2.6" />
          </g>
          <g className="pet-arm-l">
            <ellipse cx="34" cy="95" rx="8" ry="15" transform="rotate(20 34 95)" fill={bodyColor} stroke={INK} strokeWidth="2.6" />
          </g>
          <g className="pet-arm-r">
            <ellipse cx="106" cy="95" rx="8" ry="15" transform="rotate(-20 106 95)" fill={bodyColor} stroke={INK} strokeWidth="2.6" />
          </g>
        </>
      );
    }

    const legHeight = style === 'stubby' ? 11 : 15;
    return (
      <>
        <g className="pet-leg-l">
          <rect x="49" y="114" width="13" height={legHeight} rx="6.5" fill={bodyColor} stroke={INK} strokeWidth="2.8" />
          <ellipse cx="55.5" cy={114 + legHeight} rx="7.5" ry="4" fill={pawColor} stroke={INK} strokeWidth="2.2" />
        </g>
        <g className="pet-leg-r">
          <rect x="78" y="114" width="13" height={legHeight} rx="6.5" fill={bodyColor} stroke={INK} strokeWidth="2.8" />
          <ellipse cx="84.5" cy={114 + legHeight} rx="7.5" ry="4" fill={pawColor} stroke={INK} strokeWidth="2.2" />
        </g>
        <g className="pet-arm-l">
          <ellipse cx="39" cy="96" rx="7.5" ry="12" transform="rotate(22 39 96)" fill={bodyColor} stroke={INK} strokeWidth="2.7" />
        </g>
        <g className="pet-arm-r">
          <ellipse cx="101" cy="96" rx="7.5" ry="12" transform="rotate(-22 101 96)" fill={bodyColor} stroke={INK} strokeWidth="2.7" />
        </g>
      </>
    );
  };

  const renderCreature = () => {
    if (isHeroSpecies(species)) return <HeroFigure species={species} mood={mood} />;
    switch (species) {
      case 'study_cat':
        return (
          <g>
            {/* Swishing cat tail */}
            <g className="pet-tail">
              <path d="M 90 108 C 114 106, 121 84, 107 79" fill="none" stroke={meta.primaryHex} strokeWidth="10" strokeLinecap="round" />
              <path d="M 90 108 C 114 106, 121 84, 107 79" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
            </g>
            {renderLimbs(meta.primaryHex, meta.secondaryHex)}
            <g className="pet-torso">
              <ellipse cx="70" cy="100" rx="26" ry="22" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="103" rx="14" ry="13" fill="#FFFDF7" />
            </g>
            <g className="pet-head">
              <polygon points="42,46 46,19 62,34" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <polygon points="98,46 94,19 78,34" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <polygon points="47,41 49,26 58,35" fill={meta.secondaryHex} />
              <polygon points="93,41 91,26 82,35" fill={meta.secondaryHex} />
              <ellipse cx="70" cy="56" rx="31" ry="26" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <line x1="70" y1="31" x2="70" y2="39" stroke={meta.secondaryHex} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="62" y1="33" x2="64" y2="39" stroke={meta.secondaryHex} strokeWidth="3" strokeLinecap="round" />
              <line x1="78" y1="33" x2="76" y2="39" stroke={meta.secondaryHex} strokeWidth="3" strokeLinecap="round" />
              <line x1="32" y1="57" x2="44" y2="59" stroke={INK} strokeWidth="2" strokeLinecap="round" />
              <line x1="32" y1="63" x2="44" y2="62" stroke={INK} strokeWidth="2" strokeLinecap="round" />
              <line x1="108" y1="57" x2="96" y2="59" stroke={INK} strokeWidth="2" strokeLinecap="round" />
              <line x1="108" y1="63" x2="96" y2="62" stroke={INK} strokeWidth="2" strokeLinecap="round" />
              <EyesAndMouth mood={mood} y={56} spread={14} />
            </g>
          </g>
        );

      case 'sleepy_owl':
        return (
          <g>
            <g className="pet-tail">
              <polygon points="62,118 70,129 78,118" fill={meta.primaryHex} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
            </g>
            {renderLimbs(meta.primaryHex, '#F4A261', 'flipper')}
            <g className="pet-torso">
              <ellipse cx="70" cy="84" rx="31" ry="36" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="96" rx="19" ry="18" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.2" />
            </g>
            <g className="pet-head">
              <polygon points="42,41 37,23 54,34" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
              <polygon points="98,41 103,23 86,34" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
              <circle cx="56" cy="55" r="12" fill="#FFFDD0" stroke={INK} strokeWidth="2.5" />
              <circle cx="84" cy="55" r="12" fill="#FFFDD0" stroke={INK} strokeWidth="2.5" />
              <EyesAndMouth mood={mood} y={55} spread={14} nose="beak" />
            </g>
          </g>
        );

      case 'axolotl':
        return (
          <g>
            <g className="pet-tail">
              <path d="M 92 105 C 115 104, 120 88, 108 82 C 102 89, 98 96, 92 98 Z" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
            </g>
            {renderLimbs(meta.primaryHex, meta.secondaryHex, 'stubby')}
            <g className="pet-torso">
              <ellipse cx="70" cy="98" rx="23" ry="20" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="101" rx="13" ry="12" fill="#FFE8EE" />
            </g>
            <g className="pet-head">
              <path d="M 40 48 C 25 38, 23 52, 37 55 C 24 57, 26 68, 39 64" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M 100 48 C 115 38, 117 52, 103 55 C 116 57, 114 68, 101 64" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              <ellipse cx="70" cy="57" rx="32" ry="25" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <EyesAndMouth mood={mood} y={56} spread={15} />
            </g>
          </g>
        );

      case 'dumpling_dog':
        return (
          <g>
            <g className="pet-tail">
              <circle cx="99" cy="103" r="8" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.6" />
            </g>
            {renderLimbs(meta.primaryHex, meta.secondaryHex, 'stubby')}
            <g className="pet-torso">
              <ellipse cx="70" cy="100" rx="26" ry="21" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            </g>
            <g className="pet-head">
              <ellipse cx="38" cy="55" rx="9" ry="16" transform="rotate(14 38 55)" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
              <ellipse cx="102" cy="55" rx="9" ry="16" transform="rotate(-14 102 55)" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
              <path d="M 38 71 C 36 40, 52 29, 70 29 C 88 29, 104 40, 102 71 C 102 86, 88 90, 70 90 C 52 90, 38 86, 38 71 Z" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <EyesAndMouth mood={mood} y={57} spread={14} nose="snout" />
            </g>
          </g>
        );

      case 'headphone_frog':
        return (
          <g>
            {renderLimbs(meta.primaryHex, meta.secondaryHex, 'stubby')}
            <g className="pet-torso">
              <ellipse cx="70" cy="99" rx="27" ry="21" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="102" rx="18" ry="14" fill="#FFFDD0" opacity={0.9} />
            </g>
            <g className="pet-head">
              <circle cx="52" cy="37" r="12" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <circle cx="88" cy="37" r="12" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="61" rx="34" ry="25" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <path d="M 34 57 C 34 24, 106 24, 106 57" fill="none" stroke="#670626" strokeWidth="5.2" strokeLinecap="round" />
              <rect x="29" y="50" width="11" height="19" rx="5" fill="#670626" stroke={INK} strokeWidth="2.4" />
              <rect x="100" y="50" width="11" height="19" rx="5" fill="#670626" stroke={INK} strokeWidth="2.4" />
              <EyesAndMouth mood={mood} y={42} spread={18} />
            </g>
          </g>
        );

      case 'capybara':
        return (
          <g>
            {renderLimbs(meta.primaryHex, meta.accentHex, 'stubby')}
            <g className="pet-torso">
              <rect x="43" y="76" width="54" height="44" rx="22" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="102" rx="15" ry="13" fill={meta.secondaryHex} opacity={0.7} />
            </g>
            <g className="pet-head">
              <circle cx="47" cy="37" r="6.5" fill={meta.primaryHex} stroke={INK} strokeWidth="2.6" />
              <circle cx="93" cy="37" r="6.5" fill={meta.primaryHex} stroke={INK} strokeWidth="2.6" />
              <rect x="38" y="39" width="64" height="47" rx="24" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <circle cx="70" cy="30" r="8.5" fill="#FFA94D" stroke={INK} strokeWidth="2.4" />
              <path d="M 70 21 Q 75 17 77 22" stroke="#355E3B" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              <EyesAndMouth mood={mood} y={56} spread={15} nose="snout" />
            </g>
          </g>
        );

      case 'red_panda':
        return (
          <g>
            <g className="pet-tail">
              <path d="M 90 105 C 118 102, 123 76, 105 70" fill="none" stroke={meta.primaryHex} strokeWidth="14" strokeLinecap="round" />
              <path d="M 90 105 C 118 102, 123 76, 105 70" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
              <circle cx="110" cy="84" r="4" fill="#3F292B" />
            </g>
            {renderLimbs('#3F292B', '#3F292B')}
            <g className="pet-torso">
              <ellipse cx="70" cy="100" rx="24" ry="20" fill="#3F292B" stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="101" rx="14" ry="12" fill={meta.primaryHex} />
            </g>
            <g className="pet-head">
              <circle cx="44" cy="36" r="9.5" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
              <circle cx="96" cy="36" r="9.5" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
              <ellipse cx="70" cy="58" rx="31" ry="25" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="56" cy="60" rx="9" ry="7" fill={meta.secondaryHex} />
              <ellipse cx="84" cy="60" rx="9" ry="7" fill={meta.secondaryHex} />
              <EyesAndMouth mood={mood} y={56} spread={14} nose="snout" />
            </g>
          </g>
        );

      case 'penguin':
        return (
          <g>
            {renderLimbs(meta.primaryHex, meta.accentHex, 'flipper')}
            <g className="pet-torso">
              <ellipse cx="70" cy="84" rx="29" ry="37" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="91" rx="20" ry="26" fill={meta.secondaryHex} />
            </g>
            <g className="pet-head">
              <EyesAndMouth mood={mood} y={56} spread={13} nose="beak" />
            </g>
          </g>
        );

      case 'hamster':
        return (
          <g>
            <g className="pet-tail">
              <circle cx="98" cy="108" r="6" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.2" />
            </g>
            {renderLimbs(meta.primaryHex, '#FFBDC5', 'stubby')}
            <g className="pet-torso">
              <ellipse cx="70" cy="99" rx="27" ry="22" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="103" rx="17" ry="14" fill={meta.secondaryHex} />
            </g>
            <g className="pet-head">
              <circle cx="45" cy="36" r="8.5" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
              <circle cx="95" cy="36" r="8.5" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
              <circle cx="45" cy="36" r="4" fill="#FFBDC5" />
              <circle cx="95" cy="36" r="4" fill="#FFBDC5" />
              <ellipse cx="70" cy="59" rx="33" ry="27" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="67" rx="22" ry="16" fill={meta.secondaryHex} />
              <EyesAndMouth mood={mood} y={56} spread={15} />
            </g>
          </g>
        );

      case 'fox':
        return (
          <g>
            <g className="pet-tail">
              <path d="M 90 107 C 117 104, 121 76, 105 71" fill="none" stroke={meta.primaryHex} strokeWidth="13" strokeLinecap="round" />
              <path d="M 90 107 C 117 104, 121 76, 105 71" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
              <circle cx="107" cy="74" r="6" fill={meta.secondaryHex} stroke={INK} strokeWidth="2" />
            </g>
            {renderLimbs(meta.primaryHex, '#3F292B')}
            <g className="pet-torso">
              <ellipse cx="70" cy="100" rx="23" ry="20" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="102" rx="13" ry="13" fill={meta.secondaryHex} />
            </g>
            <g className="pet-head">
              <polygon points="40,46 43,17 62,34" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <polygon points="100,46 97,17 78,34" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <path d="M 37 58 C 37 38, 52 31, 70 31 C 88 31, 103 38, 103 58 C 103 76, 86 84, 70 84 C 54 84, 37 76, 37 58 Z" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <path d="M 42 66 Q 56 60 70 74 Q 84 60 98 66 C 92 79, 80 84, 70 84 C 60 84, 48 79, 42 66 Z" fill={meta.secondaryHex} />
              <EyesAndMouth mood={mood} y={55} spread={14} nose="snout" />
            </g>
          </g>
        );

      case 'bunny':
        return (
          <g>
            <g className="pet-tail">
              <circle cx="96" cy="106" r="7" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" />
            </g>
            {renderLimbs(meta.primaryHex, meta.secondaryHex)}
            <g className="pet-torso">
              <ellipse cx="70" cy="101" rx="23" ry="20" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="103" rx="13" ry="12" fill={meta.secondaryHex} opacity={0.45} />
            </g>
            <g className="pet-head">
              <ellipse cx="54" cy="24" rx="8.5" ry="20" transform="rotate(-10 54 24)" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="86" cy="24" rx="8.5" ry="20" transform="rotate(10 86 24)" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="54" cy="25" rx="4" ry="12" transform="rotate(-10 54 25)" fill={meta.secondaryHex} />
              <ellipse cx="86" cy="25" rx="4" ry="12" transform="rotate(10 86 25)" fill={meta.secondaryHex} />
              <ellipse cx="70" cy="60" rx="29" ry="25" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <EyesAndMouth mood={mood} y={59} spread={13} />
            </g>
          </g>
        );

      case 'turtle':
        return (
          <g>
            {renderLimbs(meta.secondaryHex, meta.primaryHex, 'stubby')}
            <g className="pet-torso">
              <path d="M 34 108 C 34 62, 106 62, 106 108 Z" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <path d="M 55 82 L 70 74 L 85 82 L 80 96 L 60 96 Z" fill="none" stroke={INK} strokeWidth="2" opacity={0.45} />
              <rect x="32" y="104" width="76" height="10" rx="5" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
            </g>
            <g className="pet-head">
              <circle cx="70" cy="57" r="22" fill={meta.secondaryHex} stroke={INK} strokeWidth="3" />
              <EyesAndMouth mood={mood} y={54} spread={10} />
            </g>
          </g>
        );

      case 'dragon_chick':
        return (
          <g>
            <g className="pet-tail">
              <path d="M 92 106 L 114 96 L 106 112 Z" fill={meta.primaryHex} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
            </g>
            {renderLimbs(meta.primaryHex, '#FEFFAF')}
            <g className="pet-torso">
              <polygon points="39,86 24,72 34,98" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
              <polygon points="101,86 116,72 106,98" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
              <ellipse cx="70" cy="96" rx="25" ry="24" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <ellipse cx="70" cy="100" rx="15" ry="15" fill={meta.secondaryHex} />
            </g>
            <g className="pet-head">
              <polygon points="50,36 44,18 59,31" fill="#FEFFAF" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
              <polygon points="90,36 96,18 81,31" fill="#FEFFAF" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
              <ellipse cx="70" cy="57" rx="28" ry="25" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <EyesAndMouth mood={mood} y={55} spread={13} />
            </g>
          </g>
        );

      case 'ghost':
        return (
          <g>
            {renderLimbs(meta.primaryHex, meta.secondaryHex, 'float')}
            <g className="pet-torso">
              <path
                d="M 40 122 L 40 60 C 40 32, 100 32, 100 60 L 100 122 L 88 112 L 76 123 L 64 112 L 52 123 Z"
                fill={meta.primaryHex}
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </g>
            <g className="pet-head">
              <EyesAndMouth mood={mood} y={60} spread={13} />
            </g>
          </g>
        );

      case 'cloud_sheep':
        return (
          <g>
            {renderLimbs('#FFF2DC', '#3F292B', 'stubby')}
            <g className="pet-torso">
              <circle cx="48" cy="86" r="17" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
              <circle cx="92" cy="86" r="17" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
              <circle cx="70" cy="96" r="22" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
            </g>
            <g className="pet-head">
              <circle cx="48" cy="52" r="16" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
              <circle cx="92" cy="52" r="16" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
              <circle cx="70" cy="39" r="19" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
              <circle cx="70" cy="64" r="24" fill={meta.primaryHex} />
              <ellipse cx="70" cy="63" rx="20" ry="17" fill="#FFF2DC" stroke={INK} strokeWidth="2.6" />
              <EyesAndMouth mood={mood} y={61} spread={9} />
            </g>
          </g>
        );

      case 'tiny_robot':
        return (
          <g>
            {renderLimbs(meta.primaryHex, meta.secondaryHex)}
            <g className="pet-torso">
              <rect x="47" y="84" width="46" height="34" rx="12" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.9" />
              <circle cx="70" cy="101" r="6.5" fill="#CAD183" stroke={INK} strokeWidth="2" />
            </g>
            <g className="pet-head">
              <line x1="70" y1="34" x2="70" y2="19" stroke={INK} strokeWidth="3" strokeLinecap="round" />
              <circle cx="70" cy="17" r="5" fill="#FEFFAF" stroke={INK} strokeWidth="2.4" />
              <rect x="38" y="34" width="64" height="50" rx="16" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
              <rect x="47" y="45" width="46" height="28" rx="9" fill="#1F1F24" stroke={INK} strokeWidth="2.2" />
              <g className="pet-eyes">
                {mood === 'sleepy' ? (
                  <>
                    <line x1="55" y1="59" x2="64" y2="59" stroke="#FEFFAF" strokeWidth="3" strokeLinecap="round" />
                    <line x1="76" y1="59" x2="85" y2="59" stroke="#FEFFAF" strokeWidth="3" strokeLinecap="round" />
                  </>
                ) : mood === 'happy' || mood === 'cheering' ? (
                  <>
                    <path d="M 55 60 Q 59.5 54 64 60" stroke="#FEFFAF" strokeWidth="3" fill="none" strokeLinecap="round" />
                    <path d="M 76 60 Q 80.5 54 85 60" stroke="#FEFFAF" strokeWidth="3" fill="none" strokeLinecap="round" />
                  </>
                ) : (
                  <>
                    <circle cx="59" cy="58" r="4.3" fill="#FEFFAF" />
                    <circle cx="81" cy="58" r="4.3" fill="#FEFFAF" />
                  </>
                )}
              </g>
              <path d="M 64 66 Q 70 70 76 66" stroke="#CAD183" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            </g>
          </g>
        );
    }
  };

  const effectivePose: PetPose =
    !animate ? 'idle' : pose !== 'idle' ? pose : mood === 'sleepy' ? 'sleep' : 'idle';
  const poseClass = animate ? `pet-pose-${effectivePose}` : '';
  const scale = evoMeta.scale;
  const flipTransform =
    facing === 'left'
      ? `translate(140, 0) scale(-1, 1)`
      : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 150"
      role="img"
      aria-label={`${meta.speciesLabel} ${isHeroSpecies(species) ? 'study hero' : 'mascot'}`}
      className={`${animate ? 'pet-root' : ''} ${poseClass} ${className}`.trim()}
    >
      {/* Ground shadow */}
      <ellipse cx="70" cy="136" rx="31" ry="5.5" fill="#3F292B" opacity={0.14} />

      <g transform={flipTransform}>
        <g
          className={animate ? 'pet-body-breathe' : undefined}
          transform={`translate(70, 134) scale(${scale}) translate(-70, -134)`}
        >
          {renderCreature()}
          <EvolutionBadgeLayer evolution={evolution} />
          {accessory !== 'none' && <AccessoryLayer accessory={accessory} />}
          {prop !== 'none' && <PropLayer prop={prop} signText={signText} />}
        </g>
      </g>

      {/* Sleepy floating zzz indicator */}
      {effectivePose === 'sleep' && (
        <g className="pet-zzz" fill={INK} fontWeight="800" fontFamily="sans-serif">
          <text x="98" y="34" fontSize="11">z</text>
          <text x="108" y="24" fontSize="14">z</text>
        </g>
      )}
    </svg>
  );
};
