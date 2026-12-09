import React from 'react';
import type { PetAccessoryId, PetMood, PetSpeciesId } from '../../types';
import { getPetSpeciesMeta } from './petCatalog';

interface PetSvgProps {
  species: PetSpeciesId;
  accessory?: PetAccessoryId;
  mood?: PetMood;
  size?: number;
  animate?: boolean;
  className?: string;
}

const INK = '#3F292B';

const EyesAndMouth: React.FC<{ mood?: PetMood; y?: number; spread?: number; nose?: 'dot' | 'beak' | 'snout' }> = ({
  mood = 'cozy',
  y = 58,
  spread = 14,
  nose = 'dot',
}) => (
  <g>
    {/* Blush cheeks */}
    <ellipse cx={60 - spread - 6} cy={y + 7} rx={5.5} ry={3.2} fill="#F4A2D0" opacity={0.75} />
    <ellipse cx={60 + spread + 6} cy={y + 7} rx={5.5} ry={3.2} fill="#F4A2D0" opacity={0.75} />

    {mood === 'sleepy' ? (
      <>
        <path d={`M ${60 - spread - 4} ${y} Q ${60 - spread} ${y + 4} ${60 - spread + 4} ${y}`} stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <path d={`M ${60 + spread - 4} ${y} Q ${60 + spread} ${y + 4} ${60 + spread + 4} ${y}`} stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
      </>
    ) : mood === 'happy' || mood === 'cheering' ? (
      <>
        <path d={`M ${60 - spread - 4} ${y + 1} Q ${60 - spread} ${y - 5} ${60 - spread + 4} ${y + 1}`} stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <path d={`M ${60 + spread - 4} ${y + 1} Q ${60 + spread} ${y - 5} ${60 + spread + 4} ${y + 1}`} stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
      </>
    ) : (
      <>
        <circle cx={60 - spread} cy={y} r={4} fill={INK} />
        <circle cx={60 + spread} cy={y} r={4} fill={INK} />
        <circle cx={60 - spread - 1.2} cy={y - 1.4} r={1.4} fill="#FFFDD0" />
        <circle cx={60 + spread - 1.2} cy={y - 1.4} r={1.4} fill="#FFFDD0" />
      </>
    )}

    {nose === 'beak' ? (
      <polygon points={`56,${y + 4} 64,${y + 4} 60,${y + 10}`} fill="#F4A261" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    ) : nose === 'snout' ? (
      <g>
        <ellipse cx={60} cy={y + 6} rx={7} ry={4.5} fill="#FFFDD0" stroke={INK} strokeWidth="2" />
        <circle cx={60} cy={y + 4.5} r={2} fill={INK} />
      </g>
    ) : (
      <path
        d={`M 55 ${y + 7} Q 57.5 ${y + 10.5} 60 ${y + 7} Q 62.5 ${y + 10.5} 65 ${y + 7}`}
        stroke={INK}
        strokeWidth="2.5"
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
          <polygon points="60,12 88,22 60,32 32,22" fill="#3F292B" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="47" y="25" width="26" height="8" rx="3" fill="#670626" stroke={INK} strokeWidth="2.2" />
          <line x1="84" y1="23" x2="86" y2="38" stroke="#FEFFAF" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="86" cy="39" r="3" fill="#FEFFAF" stroke={INK} strokeWidth="1.5" />
        </g>
      );
    case 'cozy_scarf':
      return (
        <g>
          <rect x="34" y="80" width="52" height="12" rx="6" fill="#670626" stroke={INK} strokeWidth="2.5" />
          <path d="M 67 88 L 78 106 L 66 108 L 59 90 Z" fill="#670626" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="38" y1="86" x2="82" y2="86" stroke="#FEFFAF" strokeWidth="2" strokeDasharray="5 4" />
        </g>
      );
    case 'round_glasses':
      return (
        <g>
          <circle cx="46" cy="58" r="10.5" fill="rgba(255,253,208,0.22)" stroke={INK} strokeWidth="2.6" />
          <circle cx="74" cy="58" r="10.5" fill="rgba(255,253,208,0.22)" stroke={INK} strokeWidth="2.6" />
          <line x1="56.5" y1="58" x2="63.5" y2="58" stroke={INK} strokeWidth="2.6" />
        </g>
      );
    case 'sun_shades':
      return (
        <g>
          <rect x="34" y="50" width="22" height="14" rx="5" fill="#1F1F24" stroke={INK} strokeWidth="2.4" />
          <rect x="64" y="50" width="22" height="14" rx="5" fill="#1F1F24" stroke={INK} strokeWidth="2.4" />
          <line x1="56" y1="55" x2="64" y2="55" stroke={INK} strokeWidth="2.6" />
          <line x1="39" y1="54" x2="45" y2="54" stroke="#FFFDD0" strokeWidth="2" strokeLinecap="round" />
          <line x1="69" y1="54" x2="75" y2="54" stroke="#FFFDD0" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'headband':
      return (
        <g>
          <path d="M 30 41 Q 60 28 90 41" fill="none" stroke="#F4A2D0" strokeWidth="7" strokeLinecap="round" />
          <path d="M 30 41 Q 60 28 90 41" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="78" cy="34" r="5" fill="#FEFFAF" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 'bow_tie':
      return (
        <g>
          <polygon points="44,82 60,89 44,96" fill="#CDBDFF" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="76,82 60,89 76,96" fill="#CDBDFF" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <circle cx="60" cy="89" r="4.5" fill="#FEFFAF" stroke={INK} strokeWidth="2.2" />
        </g>
      );
    case 'star_crown':
      return (
        <g>
          <polygon points="40,30 46,14 55,23 60,10 65,23 74,14 80,30" fill="#FEFFAF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="60" cy="23" r="2.8" fill="#670626" />
        </g>
      );
    case 'wizard_hat':
      return (
        <g>
          <ellipse cx="60" cy="31" rx="32" ry="6" fill="#4A2574" stroke={INK} strokeWidth="2.4" />
          <polygon points="42,30 62,6 78,30" fill="#66023C" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="61" cy="19" r="3" fill="#FEFFAF" />
        </g>
      );
    default:
      return null;
  }
};

export const PetSvg: React.FC<PetSvgProps> = ({
  species,
  accessory = 'none',
  mood = 'cozy',
  size = 88,
  animate = true,
  className = '',
}) => {
  const meta = getPetSpeciesMeta(species);

  const renderCreature = () => {
    switch (species) {
      case 'study_cat':
        return (
          <g>
            {/* Ears */}
            <polygon points="32,48 36,21 52,36" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <polygon points="88,48 84,21 68,36" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <polygon points="37,43 39,28 48,37" fill={meta.secondaryHex} />
            <polygon points="83,43 81,28 72,37" fill={meta.secondaryHex} />
            {/* Body & Head */}
            <ellipse cx="60" cy="86" rx="25" ry="18" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="58" rx="31" ry="26" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            {/* Forehead stripes */}
            <line x1="60" y1="33" x2="60" y2="41" stroke={meta.secondaryHex} strokeWidth="3.5" strokeLinecap="round" />
            <line x1="52" y1="35" x2="54" y2="41" stroke={meta.secondaryHex} strokeWidth="3" strokeLinecap="round" />
            <line x1="68" y1="35" x2="66" y2="41" stroke={meta.secondaryHex} strokeWidth="3" strokeLinecap="round" />
            {/* Whiskers */}
            <line x1="22" y1="59" x2="34" y2="61" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <line x1="22" y1="65" x2="34" y2="64" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <line x1="98" y1="59" x2="86" y2="61" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <line x1="98" y1="65" x2="86" y2="64" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <EyesAndMouth mood={mood} y={58} spread={14} />
          </g>
        );
      case 'sleepy_owl':
        return (
          <g>
            {/* Ear tufts */}
            <polygon points="32,39 27,22 44,32" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
            <polygon points="88,39 93,22 76,32" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
            {/* Round body */}
            <ellipse cx="60" cy="67" rx="32" ry="34" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="78" rx="19" ry="18" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.2" />
            {/* Eye rings */}
            <circle cx="46" cy="54" r="12" fill="#FFFDD0" stroke={INK} strokeWidth="2.5" />
            <circle cx="74" cy="54" r="12" fill="#FFFDD0" stroke={INK} strokeWidth="2.5" />
            <EyesAndMouth mood={mood} y={54} spread={14} nose="beak" />
          </g>
        );
      case 'axolotl':
        return (
          <g>
            {/* Frilly gills */}
            <path d="M 30 50 C 16 40, 14 54, 27 57 C 14 59, 16 70, 29 66" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M 90 50 C 104 40, 106 54, 93 57 C 106 59, 104 70, 91 66" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            {/* Body & Head */}
            <ellipse cx="60" cy="88" rx="22" ry="16" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="59" rx="32" ry="25" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <EyesAndMouth mood={mood} y={58} spread={15} />
          </g>
        );
      case 'dumpling_dog':
        return (
          <g>
            {/* Floppy ears */}
            <ellipse cx="29" cy="57" rx="9" ry="16" transform="rotate(14 29 57)" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
            <ellipse cx="91" cy="57" rx="9" ry="16" transform="rotate(-14 91 57)" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
            {/* Squishy dumpling body */}
            <path d="M 28 74 C 26 42, 42 30, 60 30 C 78 30, 94 42, 92 74 C 92 94, 78 102, 60 102 C 42 102, 28 94, 28 74 Z" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <EyesAndMouth mood={mood} y={59} spread={14} nose="snout" />
          </g>
        );
      case 'headphone_frog':
        return (
          <g>
            {/* Frog head + eye bumps */}
            <circle cx="42" cy="40" r="12" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <circle cx="78" cy="40" r="12" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="68" rx="34" ry="28" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="81" rx="21" ry="13" fill="#FFFDD0" opacity={0.85} />
            {/* Headphones */}
            <path d="M 24 61 C 24 27, 96 27, 96 61" fill="none" stroke="#670626" strokeWidth="5.5" strokeLinecap="round" />
            <rect x="19" y="54" width="11" height="20" rx="5" fill="#670626" stroke={INK} strokeWidth="2.4" />
            <rect x="90" y="54" width="11" height="20" rx="5" fill="#670626" stroke={INK} strokeWidth="2.4" />
            <EyesAndMouth mood={mood} y={45} spread={18} />
          </g>
        );
      case 'capybara':
        return (
          <g>
            {/* Tiny ears */}
            <circle cx="37" cy="39" r="6.5" fill={meta.primaryHex} stroke={INK} strokeWidth="2.6" />
            <circle cx="83" cy="39" r="6.5" fill={meta.primaryHex} stroke={INK} strokeWidth="2.6" />
            {/* Loaf body */}
            <rect x="27" y="42" width="66" height="58" rx="28" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            {/* Yuzu orange on head */}
            <circle cx="60" cy="33" r="8.5" fill="#FFA94D" stroke={INK} strokeWidth="2.4" />
            <path d="M 60 24 Q 65 20 67 25" stroke="#355E3B" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <EyesAndMouth mood={mood} y={59} spread={15} nose="snout" />
          </g>
        );
      case 'red_panda':
        return (
          <g>
            {/* Striped tail */}
            <path d="M 80 86 C 103 82, 108 62, 92 58" fill="none" stroke={meta.primaryHex} strokeWidth="14" strokeLinecap="round" />
            <path d="M 80 86 C 103 82, 108 62, 92 58" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
            {/* Ears */}
            <circle cx="34" cy="38" r="9.5" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
            <circle cx="86" cy="38" r="9.5" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
            {/* Head */}
            <ellipse cx="60" cy="87" rx="23" ry="16" fill="#3F292B" stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="60" rx="31" ry="26" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="46" cy="62" rx="9" ry="7" fill={meta.secondaryHex} />
            <ellipse cx="74" cy="62" rx="9" ry="7" fill={meta.secondaryHex} />
            <EyesAndMouth mood={mood} y={58} spread={14} nose="snout" />
          </g>
        );
      case 'penguin':
        return (
          <g>
            {/* Flippers */}
            <ellipse cx="26" cy="74" rx="8" ry="16" transform="rotate(20 26 74)" fill={meta.primaryHex} stroke={INK} strokeWidth="2.6" />
            <ellipse cx="94" cy="74" rx="8" ry="16" transform="rotate(-20 94 74)" fill={meta.primaryHex} stroke={INK} strokeWidth="2.6" />
            {/* Body */}
            <ellipse cx="60" cy="68" rx="30" ry="35" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="74" rx="21" ry="26" fill={meta.secondaryHex} />
            {/* Feet */}
            <ellipse cx="46" cy="102" rx="9" ry="4.5" fill={meta.accentHex} stroke={INK} strokeWidth="2.2" />
            <ellipse cx="74" cy="102" rx="9" ry="4.5" fill={meta.accentHex} stroke={INK} strokeWidth="2.2" />
            <EyesAndMouth mood={mood} y={55} spread={13} nose="beak" />
          </g>
        );
      case 'hamster':
        return (
          <g>
            <circle cx="35" cy="38" r="8.5" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
            <circle cx="85" cy="38" r="8.5" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
            <circle cx="35" cy="38" r="4" fill="#FFBDC5" />
            <circle cx="85" cy="38" r="4" fill="#FFBDC5" />
            {/* Chubby cheeks */}
            <ellipse cx="60" cy="69" rx="35" ry="33" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="79" rx="24" ry="20" fill={meta.secondaryHex} />
            <EyesAndMouth mood={mood} y={58} spread={15} />
          </g>
        );
      case 'fox':
        return (
          <g>
            <polygon points="30,48 33,19 52,36" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <polygon points="90,48 87,19 68,36" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <ellipse cx="60" cy="87" rx="22" ry="15" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <path d="M 27 60 C 27 40, 42 33, 60 33 C 78 33, 93 40, 93 60 C 93 78, 76 86, 60 86 C 44 86, 27 78, 27 60 Z" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <path d="M 32 68 Q 46 62 60 76 Q 74 62 88 68 C 82 81, 70 86, 60 86 C 50 86, 38 81, 32 68 Z" fill={meta.secondaryHex} />
            <EyesAndMouth mood={mood} y={57} spread={14} nose="snout" />
          </g>
        );
      case 'bunny':
        return (
          <g>
            <ellipse cx="44" cy="27" rx="8.5" ry="20" transform="rotate(-10 44 27)" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="76" cy="27" rx="8.5" ry="20" transform="rotate(10 76 27)" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="44" cy="28" rx="4" ry="12" transform="rotate(-10 44 28)" fill={meta.secondaryHex} />
            <ellipse cx="76" cy="28" rx="4" ry="12" transform="rotate(10 76 28)" fill={meta.secondaryHex} />
            <ellipse cx="60" cy="88" rx="22" ry="15" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="64" rx="29" ry="25" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <EyesAndMouth mood={mood} y={62} spread={13} />
          </g>
        );
      case 'turtle':
        return (
          <g>
            {/* Shell */}
            <path d="M 26 78 C 26 42, 94 42, 94 78 Z" fill={meta.primaryHex} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <rect x="24" y="75" width="72" height="10" rx="5" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
            {/* Head peeking */}
            <circle cx="60" cy="59" r="22" fill={meta.secondaryHex} stroke={INK} strokeWidth="3" />
            <EyesAndMouth mood={mood} y={56} spread={10} />
          </g>
        );
      case 'dragon_chick':
        return (
          <g>
            {/* Horns & wings */}
            <polygon points="40,38 34,20 49,33" fill="#FEFFAF" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="80,38 86,20 71,33" fill="#FEFFAF" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="29,70 15,58 23,81" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="91,70 105,58 97,81" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
            {/* Round body */}
            <ellipse cx="60" cy="67" rx="30" ry="33" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <ellipse cx="60" cy="82" rx="18" ry="14" fill={meta.secondaryHex} />
            <EyesAndMouth mood={mood} y={57} spread={13} />
          </g>
        );
      case 'ghost':
        return (
          <g>
            <path
              d="M 30 98 L 30 58 C 30 34, 90 34, 90 58 L 90 98 L 78 90 L 66 99 L 54 90 L 42 99 Z"
              fill={meta.primaryHex}
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <EyesAndMouth mood={mood} y={59} spread={13} />
          </g>
        );
      case 'cloud_sheep':
        return (
          <g>
            {/* Fluffy wool cloud */}
            <circle cx="38" cy="54" r="16" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
            <circle cx="82" cy="54" r="16" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
            <circle cx="60" cy="41" r="19" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
            <circle cx="41" cy="76" r="16" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
            <circle cx="79" cy="76" r="16" fill={meta.primaryHex} stroke={INK} strokeWidth="2.8" />
            <circle cx="60" cy="66" r="24" fill={meta.primaryHex} />
            {/* Face */}
            <ellipse cx="60" cy="65" rx="20" ry="17" fill="#FFF2DC" stroke={INK} strokeWidth="2.6" />
            <EyesAndMouth mood={mood} y={63} spread={9} />
          </g>
        );
      case 'tiny_robot':
        return (
          <g>
            {/* Antenna */}
            <line x1="60" y1="34" x2="60" y2="20" stroke={INK} strokeWidth="3" strokeLinecap="round" />
            <circle cx="60" cy="18" r="5" fill="#FEFFAF" stroke={INK} strokeWidth="2.4" />
            {/* Head box */}
            <rect x="28" y="34" width="64" height="50" rx="16" fill={meta.primaryHex} stroke={INK} strokeWidth="3" />
            <rect x="37" y="45" width="46" height="28" rx="9" fill="#1F1F24" stroke={INK} strokeWidth="2.2" />
            {/* Glowing visor eyes */}
            {mood === 'sleepy' ? (
              <>
                <line x1="45" y1="59" x2="54" y2="59" stroke="#FEFFAF" strokeWidth="3" strokeLinecap="round" />
                <line x1="66" y1="59" x2="75" y2="59" stroke="#FEFFAF" strokeWidth="3" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="49" cy="58" r="4.5" fill="#FEFFAF" />
                <circle cx="71" cy="58" r="4.5" fill="#FEFFAF" />
              </>
            )}
            <path d="M 54 66 Q 60 70 66 66" stroke="#CAD183" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            {/* Chest plate */}
            <rect x="42" y="84" width="36" height="17" rx="8" fill={meta.secondaryHex} stroke={INK} strokeWidth="2.8" />
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={`${meta.speciesLabel} mascot`}
      className={`${animate ? 'pet-idle-float' : ''} ${className}`.trim()}
    >
      {/* Soft ground shadow */}
      <ellipse cx="60" cy="107" rx="28" ry="5" fill="#3F292B" opacity={0.14} />
      {renderCreature()}
      {accessory !== 'none' && <AccessoryLayer accessory={accessory} />}
    </svg>
  );
};
