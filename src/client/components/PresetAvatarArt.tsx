import { useId } from "react"
import type { ReactNode } from "react"
import { getPresetAvatar } from "../../shared/avatars"
import type { PresetAvatarId } from "../../shared/avatars"

const INK = "#151a18"
const GOLD = "#f0c66e"
const GOLD_DARK = "#b98a35"
const CREAM = "#f8eed6"
const DARK = "#1c2220"
const DARK_MID = "#2c3431"
const RED = "#c94b4b"
const BLUE = "#284c70"

const SKIN_LIGHT = "#f4e4c1"
const SKIN_WARM = "#e8d0a0"
const SKIN_TAN = "#d4b07d"
const SKIN_DEEP = "#b68757"
const SKIN_RICH = "#8c5c38"

const LINE = {
  stroke: INK,
  strokeWidth: 2.3,
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
}

const THIN = {
  stroke: INK,
  strokeWidth: 1.5,
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
}

function renderPortrait(id: PresetAvatarId, hatchUrl: string): ReactNode {
  switch (id) {
    // ─── POKER INFLUENCERS (8) ──────────────────────────────────────────────
    case "phil-hellmuth":
      return <>
        <path d="M16 102 C18 82 32 76 50 76 C68 76 82 82 84 102 Z" fill={DARK} {...LINE} />
        <path d="M40 77 L50 94 L60 77 Z" fill={GOLD} {...THIN} />
        <path d="M43 77 L50 88 L57 77" fill="none" stroke={INK} strokeWidth={2} />
        <rect x={43} y={68} width={14} height={12} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={30} cy={52} rx={4.5} ry={6.5} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={70} cy={52} rx={4.5} ry={6.5} fill={SKIN_WARM} {...THIN} />
        <path d="M31 38 C31 28 69 28 69 38 L68 58 C67 69 59 75 50 75 C41 75 33 69 32 58 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M55 38 L68 38 L67 58 C66 68 59 74 51 74 Z" fill={hatchUrl} opacity={0.26} />
        {/* Black Baseball Cap + Gold Spade Crest */}
        <path d="M27 37 C27 18 37 13 50 13 C63 13 73 18 73 37 Z" fill={DARK} {...LINE} />
        <path d="M50 19 C47.5 22.5 44.5 24 44.5 26.2 C44.5 27.6 45.7 28.4 47.2 28.1 C48.2 27.9 48.9 27.3 49.4 26.6 L48.4 29.8 L51.6 29.8 L50.6 26.6 C51.1 27.3 51.8 27.9 52.8 28.1 C54.3 28.4 55.5 27.6 55.5 26.2 C55.5 24 52.5 22.5 50 19 Z" fill={GOLD} />
        <path d="M23 36 C33 30 67 30 77 36 C78 39 74 41 68 40 C58 37.5 42 37.5 32 40 C26 41 22 39 23 36 Z" fill={DARK_MID} {...LINE} />
        {/* Raised Brows & Aviator Sunglasses */}
        <path d="M36 42 Q41 39 46 42 M54 41 Q59 38.5 64 41.5" fill="none" stroke={INK} strokeWidth={2.3} strokeLinecap="round" />
        <path d="M31 45 C31 43 47 43 48 46 C48 53 45 57 39 57 C33 57 31 52 31 45 Z" fill={DARK} {...LINE} />
        <path d="M69 45 C69 43 53 43 52 46 C52 53 55 57 61 57 C67 57 69 52 69 45 Z" fill={DARK} {...LINE} />
        <path d="M47 46 Q50 44.5 53 46" fill="none" stroke={GOLD} strokeWidth={2.1} />
        <path d="M34 52 L40 45.5 L43 45.5 L36.5 53.5 Z" fill={GOLD} opacity={0.68} />
        <path d="M55 52 L61 45.5 L64 45.5 L57.5 53.5 Z" fill={GOLD} opacity={0.68} />
        <path d="M50 53 L48.5 59 Q50 60.5 52 59.5" fill="none" {...THIN} />
        <path d="M41 64.5 Q51 69.5 60 62" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        <path d="M44 65.5 Q51 68 57 64" fill="#ffffff" opacity={0.9} />
      </>

    case "doyle-brunson":
      return <>
        <path d="M14 102 C16 82 32 76 50 76 C68 76 84 82 86 102 Z" fill={DARK} {...LINE} />
        <path d="M37 76 L50 101 L63 76 Z" fill={CREAM} {...THIN} />
        <path d="M43 78 L50 87 L57 78" fill="none" stroke={INK} strokeWidth={2.3} />
        <path d="M47 88 L45 100 M53 88 L55 100" stroke={INK} strokeWidth={2.1} />
        <polygon points="50,82 54.5,87 50,92 45.5,87" fill={GOLD} {...THIN} />
        <rect x={42} y={69} width={16} height={10} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={29} cy={54} rx={4.5} ry={6} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={71} cy={54} rx={4.5} ry={6} fill={SKIN_WARM} {...THIN} />
        <path d="M30 40 C30 33 70 33 70 40 L70 59 C70 70 61 76 50 76 C39 76 30 70 30 59 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M56 40 L70 40 L69 60 C68 69 60 75 51 75 Z" fill={hatchUrl} opacity={0.26} />
        <path d="M30 44 L34 44 L33 56 L30 54 Z M70 44 L66 44 L67 56 L70 54 Z" fill={CREAM} {...THIN} />
        {/* White Stetson Cowboy Hat */}
        <path d="M27 36 C28 17 35 12 43 13 C47 14 48 16 50 16 C52 16 53 14 57 13 C65 12 72 17 73 36 Z" fill={CREAM} {...LINE} />
        <path d="M44 15 Q50 22 56 15" fill="none" stroke={GOLD_DARK} strokeWidth={2} opacity={0.7} />
        <path d="M27.5 32 Q50 35 72.5 32 L73 37 Q50 40 27 37 Z" fill={DARK} {...THIN} />
        <rect x={46} y={32.8} width={8} height={5.5} rx={1.2} fill={GOLD} {...THIN} />
        <path d="M9 32 C12 42 26 42 50 41 C74 42 88 42 91 32 C84 37 69 36 50 36 C31 36 16 37 9 32 Z" fill={CREAM} {...LINE} />
        {/* Bushy White Brows & Warm Grin */}
        <path d="M35 48 Q40 44.5 46 47.5 M54 47.5 Q60 44.5 65 48" fill="none" stroke={CREAM} strokeWidth={3.8} strokeLinecap="round" />
        <path d="M35 48 Q40 44.5 46 47.5 M54 47.5 Q60 44.5 65 48" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
        <circle cx={41} cy={52.5} r={2.3} fill={INK} />
        <circle cx={59} cy={52.5} r={2.3} fill={INK} />
        <circle cx={41.8} cy={51.7} r={0.8} fill="#fff" />
        <circle cx={59.8} cy={51.7} r={0.8} fill="#fff" />
        <path d="M50 53 L48 60 Q50 61.5 52.5 60" fill="none" {...THIN} />
        <path d="M38 64.5 Q50 72.5 62 64.5" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      </>

    case "daniel-negreanu":
      return <>
        <path d="M15 102 C17 82 32 76 50 76 C68 76 83 82 85 102 Z" fill={DARK_MID} {...LINE} />
        <path d="M38 77 Q50 86 62 77 L60 96 Q50 99 40 96 Z" fill={DARK} {...THIN} />
        <line x1={44} y1={81} x2={43} y2={96} stroke={CREAM} strokeWidth={1.8} strokeLinecap="round" />
        <line x1={56} y1={81} x2={57} y2={96} stroke={CREAM} strokeWidth={1.8} strokeLinecap="round" />
        <circle cx={70} cy={89} r={5} fill={GOLD} {...THIN} />
        <circle cx={70} cy={89} r={2.2} fill={DARK} />
        <rect x={43} y={68} width={14} height={11} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={31} cy={52} rx={4.2} ry={6} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={69} cy={52} rx={4.2} ry={6} fill={SKIN_WARM} {...THIN} />
        <path d="M32 37 C32 25 68 25 68 37 L67 57 C66 68 58 75 50 75 C42 75 34 68 33 57 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M55 37 L68 37 L67 57 C66 67 59 74 51 74 Z" fill={hatchUrl} opacity={0.22} />
        {/* Light Goatee Stubble */}
        <path d="M36 60 C38 69 43 75 50 75 C57 75 62 69 64 60 C60 66 55 68.5 50 68.5 C45 68.5 40 66 36 60 Z" fill={DARK_MID} opacity={0.34} />
        {/* Swept Tousled Hair */}
        <path d="M29 44 C27 28 33 17 48 16 C61 15 72 22 71 42 C68 33 61 29 50 30 C40 31 33 34 29 44 Z" fill={DARK} {...LINE} />
        <path d="M37 44 Q42 41 46 43.5 M54 43.5 Q58 41 63 44" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        <circle cx={42} cy={49.5} r={2.5} fill={INK} />
        <circle cx={58} cy={49.5} r={2.5} fill={INK} />
        <circle cx={42.8} cy={48.6} r={0.9} fill="#fff" />
        <circle cx={58.8} cy={48.6} r={0.9} fill="#fff" />
        <path d="M50 50 L48.5 56.5 Q50 57.5 52 56.5" fill="none" {...THIN} />
        <path d="M39 61 Q50 71 61 61 Z" fill="#ffffff" {...THIN} />
      </>

    case "phil-ivey":
      return <>
        {/* High-Collar Track Jacket / Turtleneck */}
        <path d="M14 102 C17 82 32 76 50 76 C68 76 83 82 86 102 Z" fill={DARK} {...LINE} />
        <path d="M39 76 L39 87 Q50 91 61 87 L61 76" fill={DARK_MID} {...THIN} />
        <line x1={50} y1={85} x2={50} y2={102} stroke={GOLD} strokeWidth={2} />
        <rect x={43} y={67} width={14} height={12} rx={4} fill={SKIN_RICH} {...THIN} />
        <ellipse cx={30} cy={51} rx={4.2} ry={6.5} fill={SKIN_RICH} {...THIN} />
        <ellipse cx={70} cy={51} rx={4.2} ry={6.5} fill={SKIN_RICH} {...THIN} />
        {/* Clean-Shaved Sculpted Head */}
        <path d="M31 44 C31 24 38 19 50 19 C62 19 69 24 69 44 L68 58 C67 69 59 75 50 75 C41 75 33 69 32 58 Z" fill={SKIN_DEEP} {...LINE} />
        <path d="M54 21 C63 23 69 29 69 44 L68 58 C67 68 59 74 51 74 Z" fill={hatchUrl} opacity={0.32} />
        {/* Subtle Crown Highlight */}
        <path d="M39 27 Q45 23 52 25" fill="none" stroke={GOLD} strokeWidth={1.8} opacity={0.45} strokeLinecap="round" />
        {/* Intense Iconic Focused Poker Stare */}
        <path d="M35 45 L46.5 47.5 M65 45 L53.5 47.5" stroke={INK} strokeWidth={2.7} strokeLinecap="round" />
        <ellipse cx={41.5} cy={50.5} rx={4.2} ry={2.4} fill="#ffffff" {...THIN} />
        <ellipse cx={58.5} cy={50.5} rx={4.2} ry={2.4} fill="#ffffff" {...THIN} />
        <circle cx={42} cy={50.5} r={2} fill={INK} />
        <circle cx={58} cy={50.5} r={2} fill={INK} />
        {/* Broad Nose & Composed Stoic Mouth */}
        <path d="M50 49 L47.5 58 Q50 60 52.5 58" fill="none" {...THIN} />
        <path d="M42 64.5 Q50 63.5 58 64.5" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      </>

    case "tom-dwan":
      return <>
        {/* Relaxed Open-Collar Dark Shirt */}
        <path d="M16 102 C18 82 32 76 50 76 C68 76 82 82 84 102 Z" fill={DARK} {...LINE} />
        <path d="M39 76 L50 93 L61 76" fill={SKIN_WARM} {...THIN} />
        <path d="M35 77 L46 92 L41 76 Z M65 77 L54 92 L59 76 Z" fill={DARK_MID} {...THIN} />
        <rect x={43} y={67} width={14} height={12} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={31} cy={53} rx={4} ry={6} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={69} cy={53} rx={4} ry={6} fill={SKIN_WARM} {...THIN} />
        {/* Lean Face */}
        <path d="M32 37 C32 25 68 25 68 37 L66 59 C65 69 58 75 50 75 C42 75 35 69 34 59 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M55 37 L68 37 L66 59 C65 68 58 74 51 74 Z" fill={hatchUrl} opacity={0.24} />
        {/* Signature Tousled Swept Bangs */}
        <path d="M28 45 C26 24 36 16 50 16 C64 16 74 24 72 45 C68 36 62 34 55 38 L52 31 L44 40 L41 33 C35 35 31 39 28 45 Z" fill="#3a2a1e" {...LINE} />
        {/* Wide Unblinking Soul-Read Stare */}
        <path d="M35 44 Q41 42 46 44 M54 44 Q59 42 65 44" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        <circle cx={41.5} cy={50.5} r={4.1} fill="#ffffff" {...THIN} />
        <circle cx={58.5} cy={50.5} r={4.1} fill="#ffffff" {...THIN} />
        <circle cx={41.8} cy={50.5} r={2.2} fill={INK} />
        <circle cx={58.2} cy={50.5} r={2.2} fill={INK} />
        <circle cx={42.6} cy={49.6} r={0.8} fill="#fff" />
        <circle cx={59} cy={49.6} r={0.8} fill="#fff" />
        <path d="M50 51 L48.5 58 L51.8 58" fill="none" {...THIN} />
        <path d="M43 65 Q50 64 57 65.5" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      </>

    case "garrett-adelstein":
      return <>
        {/* Fitted Dark Athletic Quarter-Zip */}
        <path d="M13 102 C16 81 31 76 50 76 C69 76 84 81 87 102 Z" fill={DARK} {...LINE} />
        <path d="M39 76 L39 85 Q50 89 61 85 L61 76" fill={DARK_MID} {...THIN} />
        <line x1={50} y1={84} x2={50} y2={98} stroke={GOLD} strokeWidth={1.8} strokeLinecap="round" />
        <rect x={42} y={67} width={16} height={12} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={30} cy={52} rx={4} ry={6} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={70} cy={52} rx={4} ry={6} fill={SKIN_WARM} {...THIN} />
        {/* Chiseled Athletic Jawline */}
        <path d="M31 37 C31 26 69 26 69 37 L67 59 C66 69 58 75 50 75 C42 75 34 69 33 59 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M55 37 L69 37 L67 59 C66 68 58 74 51 74 Z" fill={hatchUrl} opacity={0.22} />
        {/* Light Rugged Beard Stubble */}
        <path d="M33 55 C34 68 41 75 50 75 C59 75 66 68 67 55 L63 56 C62 63 57 67 50 67 C43 67 38 63 37 56 Z" fill="#3a2f28" opacity={0.42} />
        {/* Thick Swept Dark Hair */}
        <path d="M28 43 C26 24 35 15 51 15 C66 15 74 23 72 42 C68 32 61 28 50 29 C40 30 33 34 28 43 Z" fill="#2c221c" {...LINE} />
        <path d="M37 22 Q50 18 64 23" fill="none" stroke={GOLD} strokeWidth={1.3} opacity={0.35} strokeLinecap="round" />
        {/* Intense Focused High-Stakes Stare & Calm Smirk */}
        <path d="M35 44.5 L46 46 M65 44.5 L54 46" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={41.5} cy={49.5} r={2.3} fill={INK} />
        <circle cx={58.5} cy={49.5} r={2.3} fill={INK} />
        <circle cx={42.2} cy={48.8} r={0.8} fill="#fff" />
        <circle cx={59.2} cy={48.8} r={0.8} fill="#fff" />
        <path d="M50 49 L48.5 57 L52 57" fill="none" {...THIN} />
        <path d="M42.5 64 Q50 67 58 63.5" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      </>

    case "patrik-antonius":
      return <>
        {/* Sleek Unbuttoned Dark Designer Blazer & Collar */}
        <path d="M15 102 C18 82 32 76 50 76 C68 76 82 82 85 102 Z" fill={DARK} {...LINE} />
        <path d="M40 76 L50 96 L60 76 Z" fill={SKIN_WARM} {...THIN} />
        <path d="M35 77 L46 95 L41 76 Z M65 77 L54 95 L59 76 Z" fill={DARK_MID} {...THIN} />
        {/* Medium-Long Swept Scandinavian Hair (Back Sides) */}
        <path d="M25 46 C24 22 35 15 50 15 C65 15 76 22 75 46 C75 56 72 64 68 67 L32 67 C28 64 25 56 25 46 Z" fill="#8c6943" {...LINE} />
        <rect x={43} y={67} width={14} height={12} rx={4} fill={SKIN_WARM} {...THIN} />
        {/* Sharp Chiseled Cheekbones */}
        <path d="M32 37 C32 26 68 26 68 37 L66 58 C64 69 57 75 50 75 C43 75 36 69 34 58 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M55 37 L68 37 L66 58 C64 68 57 74 51 74 Z" fill={hatchUrl} opacity={0.24} />
        {/* Slick Swept-Back Golden-Brown Hair */}
        <path d="M28 44 C27 25 36 16 50 16 C64 16 73 25 72 44 C68 33 60 28 50 28 C40 28 32 33 28 44 Z" fill="#a67e4f" {...LINE} />
        <path d="M35 24 Q50 19 65 24 M38 28 Q50 24 62 28" fill="none" stroke={GOLD} strokeWidth={1.4} opacity={0.55} strokeLinecap="round" />
        {/* Piercing Cool Steel-Blue Nordic Stare */}
        <path d="M35 45 L46 46.5 M65 45 L54 46.5" stroke="#5e452b" strokeWidth={2.4} strokeLinecap="round" />
        <ellipse cx={41.5} cy={50} rx={3.8} ry={2.1} fill="#d9eef7" {...THIN} />
        <ellipse cx={58.5} cy={50} rx={3.8} ry={2.1} fill="#d9eef7" {...THIN} />
        <circle cx={41.5} cy={50} r={1.8} fill="#2d648a" />
        <circle cx={58.5} cy={50} r={1.8} fill="#2d648a" />
        <circle cx={41.5} cy={50} r={0.9} fill={INK} />
        <circle cx={58.5} cy={50} r={0.9} fill={INK} />
        <path d="M50 49 L48.5 57.5 L51.8 57.5" fill="none" {...THIN} />
        <line x1={43} y1={64.5} x2={57} y2={64.5} stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      </>

    case "nik-airball":
      return <>
        {/* Dark Open-Collar Shirt + Iconic Chunky Gold Chain */}
        <path d="M13 102 C16 81 31 76 50 76 C69 76 84 81 87 102 Z" fill={DARK} {...LINE} />
        <polygon points="38,76 50,97 62,76" fill={SKIN_TAN} {...THIN} />
        <path d="M37 82 Q50 96 63 82" fill="none" stroke={GOLD} strokeWidth={3.6} strokeLinecap="round" />
        <path d="M37 82 Q50 96 63 82" fill="none" stroke={INK} strokeWidth={1.1} strokeDasharray="2 2.5" />
        <rect x={42} y={68} width={16} height={10} rx={4} fill={SKIN_TAN} {...THIN} />
        <ellipse cx={29} cy={52} rx={4.2} ry={6} fill={SKIN_TAN} {...THIN} />
        <ellipse cx={71} cy={52} rx={4.2} ry={6} fill={SKIN_TAN} {...THIN} />
        {/* Broad Face */}
        <path d="M30 37 C30 26 70 26 70 37 L69 58 C68 70 60 77 50 77 C40 77 32 70 31 58 Z" fill={SKIN_TAN} {...LINE} />
        {/* Thick Manicured Full Black Beard */}
        <path d="M31 52 C31 70 40 79 50 79 C60 79 69 70 69 52 L65 54 C64 63 59 67 50 67 C41 67 36 63 35 54 Z" fill={DARK} {...LINE} />
        <path d="M39 61 Q50 58 61 61" fill="none" stroke={DARK} strokeWidth={3.2} strokeLinecap="round" />
        {/* Voluminous Sculpted Dark Hair */}
        <path d="M27 42 C25 22 35 13 50 13 C65 13 75 22 73 42 C68 31 61 28 50 28 C39 28 32 31 27 42 Z" fill={DARK} {...LINE} />
        {/* Flashy Gold-Rimmed Designer Shades */}
        <rect x={31} y={44} width={17} height={11} rx={3.5} fill={DARK} stroke={GOLD} strokeWidth={2.1} />
        <rect x={52} y={44} width={17} height={11} rx={3.5} fill={DARK} stroke={GOLD} strokeWidth={2.1} />
        <line x1={48} y1={48} x2={52} y2={48} stroke={GOLD} strokeWidth={2.2} />
        <path d="M34 52 L40 46 L43 46 L36.5 53 Z M55 52 L61 46 L64 46 L57.5 53 Z" fill={GOLD} opacity={0.62} />
        {/* Loud Charismatic High-Roller Grin */}
        <path d="M40 63.5 Q50 72 60 63.5 Z" fill="#ffffff" {...THIN} />
      </>

    // ─── MODERN WORLD LEADERS (8) ───────────────────────────────────────────
    case "barack-obama":
      return <>
        {/* Tailored Suit + Crimson Tie + Lapel Pin */}
        <path d="M14 102 C17 82 32 76 50 76 C68 76 83 82 86 102 Z" fill={DARK} {...LINE} />
        <polygon points="39,76 50,98 61,76" fill={CREAM} {...THIN} />
        <polygon points="47,79 53,79 54,99 50,102 46,99" fill={RED} {...THIN} />
        <rect x={62} y={87} width={6} height={4} rx={0.8} fill={GOLD} {...THIN} />
        <rect x={43} y={68} width={14} height={11} rx={4} fill={SKIN_RICH} {...THIN} />
        {/* Distinctive Prominent Ears */}
        <ellipse cx={28.5} cy={52} rx={5.2} ry={7.2} fill={SKIN_DEEP} {...LINE} />
        <ellipse cx={71.5} cy={52} rx={5.2} ry={7.2} fill={SKIN_DEEP} {...LINE} />
        {/* Sculpted Face */}
        <path d="M32 37 C32 24 68 24 68 37 L66 59 C65 70 58 76 50 76 C42 76 35 70 34 59 Z" fill={SKIN_DEEP} {...LINE} />
        <path d="M55 37 L68 37 L66 59 C65 69 58 75 51 75 Z" fill={hatchUrl} opacity={0.28} />
        {/* Close-Cropped Salt-and-Pepper Hair */}
        <path d="M31 39 C30 23 39 18 50 18 C61 18 70 23 69 39 C65 30 59 27 50 27 C41 27 35 30 31 39 Z" fill="#464d52" {...LINE} />
        <path d="M36 24 Q50 20 64 24" fill="none" stroke={CREAM} strokeWidth={1.6} opacity={0.55} strokeDasharray="3 3" />
        {/* Warm Composed Eyes & Iconic Smile */}
        <path d="M36 44 Q41 42 46 44.5 M54 44.5 Q59 42 64 44" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        <circle cx={41.5} cy={49.5} r={2.3} fill={INK} />
        <circle cx={58.5} cy={49.5} r={2.3} fill={INK} />
        <circle cx={42.2} cy={48.8} r={0.8} fill="#fff" />
        <circle cx={59.2} cy={48.8} r={0.8} fill="#fff" />
        <path d="M50 49 L48 57 Q50 58.5 52.5 57" fill="none" {...THIN} />
        <path d="M39 62.5 Q50 71 61 62.5 Z" fill="#ffffff" {...THIN} />
      </>

    case "donald-trump":
      return <>
        {/* Navy Suit + Bold Red Tie */}
        <path d="M13 102 C16 82 31 76 50 76 C69 76 84 82 87 102 Z" fill={BLUE} {...LINE} />
        <polygon points="38,76 50,99 62,76" fill={CREAM} {...THIN} />
        <polygon points="46.5,79 53.5,79 55,101 50,103 45,101" fill={RED} {...THIN} />
        <rect x={42} y={69} width={16} height={10} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={30} cy={53} rx={4.2} ry={6} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={70} cy={53} rx={4.2} ry={6} fill={SKIN_WARM} {...THIN} />
        {/* Broad Jawline Face */}
        <path d="M31 38 C31 28 69 28 69 38 L70 59 C69 70 61 76 50 76 C39 76 31 70 30 59 Z" fill="#f1c58e" {...LINE} />
        <path d="M55 38 L69 38 L70 59 C69 69 61 75 51 75 Z" fill={hatchUrl} opacity={0.22} />
        {/* Iconic Sweeping Golden Pompadour */}
        <path d="M27 43 C22 27 31 14 52 14 C69 14 79 20 75 34 C72 28 63 27 51 29 C38 31 32 35 27 43 Z" fill={GOLD} {...LINE} />
        <path d="M31 28 C42 20 59 19 72 25" fill="none" stroke={GOLD_DARK} strokeWidth={2} strokeLinecap="round" />
        <path d="M28 34 Q36 28 48 27" fill="none" stroke={GOLD_DARK} strokeWidth={1.5} strokeLinecap="round" />
        {/* Heavy Brows, Narrow Confident Stare & Signature Pursed Mouth */}
        <path d="M35 44 L46 46 M65 44 L54 46" stroke={GOLD_DARK} strokeWidth={2.8} strokeLinecap="round" />
        <circle cx={41} cy={49.5} r={2.1} fill={INK} />
        <circle cx={59} cy={49.5} r={2.1} fill={INK} />
        <path d="M50 50 L48.5 57.5 Q50 59 52 57.5" fill="none" {...THIN} />
        <path d="M44 64.5 Q50 62 56 64.5 Q50 67.5 44 64.5 Z" fill="#d99a74" {...THIN} />
      </>

    case "xi-jinping":
      return <>
        {/* Dark Formal Suit + Crimson Tie */}
        <path d="M13 102 C16 82 31 76 50 76 C69 76 84 82 87 102 Z" fill={DARK} {...LINE} />
        <polygon points="39,76 50,98 61,76" fill={CREAM} {...THIN} />
        <polygon points="47,79 53,79 54,100 50,102 46,100" fill={RED} {...THIN} />
        <rect x={42} y={69} width={16} height={10} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={29} cy={53} rx={4.2} ry={6} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={71} cy={53} rx={4.2} ry={6} fill={SKIN_WARM} {...THIN} />
        {/* Round Composed Dignified Face */}
        <path d="M30 38 C30 27 70 27 70 38 L70 58 C69 70 61 76 50 76 C39 76 31 70 30 58 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M55 38 L70 38 L70 58 C69 69 61 75 51 75 Z" fill={hatchUrl} opacity={0.22} />
        {/* Neatly Swept-Back Jet-Black Hair */}
        <path d="M29 42 C27 25 35 16 50 16 C65 16 73 25 71 42 C67 32 61 28 50 28 C39 28 33 32 29 42 Z" fill={DARK} {...LINE} />
        <path d="M37 22 Q50 18 63 22" fill="none" stroke={CREAM} strokeWidth={1.3} opacity={0.35} strokeLinecap="round" />
        {/* Calm Composed Eyes & Unreadable Slight Smile */}
        <path d="M36 45 Q41 43.5 46 45.5 M54 45.5 Q59 43.5 64 45" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        <path d="M37 50 Q41.5 48 46 50 M54 50 Q58.5 48 63 50" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        <path d="M50 51 L48.5 58 Q50 59.5 52 58" fill="none" {...THIN} />
        <path d="M41.5 64.5 Q50 67.5 58.5 64.5" fill="none" stroke={INK} strokeWidth={2.3} strokeLinecap="round" />
      </>

    case "lee-kuan-yew":
      return <>
        {/* Iconic Crisp White PAP Open-Collar Shirt */}
        <path d="M14 102 C17 82 32 76 50 76 C68 76 83 82 86 102 Z" fill="#f7f4ec" {...LINE} />
        <path d="M41 76 L50 93 L59 76" fill={SKIN_WARM} {...THIN} />
        <path d="M35 77 L46 92 L41 76 Z M65 77 L54 92 L59 76 Z" fill="#e8e2d4" {...THIN} />
        <line x1={50} y1={91} x2={50} y2={102} stroke="#c8c0b0" strokeWidth={1.5} />
        <rect x={43} y={68} width={14} height={11} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={30} cy={52} rx={4.2} ry={6.2} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={70} cy={52} rx={4.2} ry={6.2} fill={SKIN_WARM} {...THIN} />
        {/* Distinguished Statesman Face */}
        <path d="M31 38 C31 25 69 25 69 38 L67 59 C66 69 58 75 50 75 C42 75 34 69 33 59 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M55 38 L69 38 L67 59 C66 68 58 74 51 74 Z" fill={hatchUrl} opacity={0.24} />
        {/* Combed Silver-Dark Side-Parted Hair with High Brow */}
        <path d="M30 43 C28 24 37 16 51 16 C65 16 72 24 70 43 C66 32 60 28 49 27 L41 31 C36 30 32 35 30 43 Z" fill="#5e6469" {...LINE} />
        <path d="M37 22 Q50 18 64 23 M41 26 Q52 23 63 27" fill="none" stroke={CREAM} strokeWidth={1.5} opacity={0.65} strokeLinecap="round" />
        {/* Sharp Authoritative Brows & Wise Piercing Gaze */}
        <path d="M36 44 Q41 42 46 44.5 M54 44.5 Q59 42 64 44" fill="none" stroke={INK} strokeWidth={2.3} strokeLinecap="round" />
        <circle cx={41.5} cy={49.5} r={2.2} fill={INK} />
        <circle cx={58.5} cy={49.5} r={2.2} fill={INK} />
        <circle cx={42.2} cy={48.8} r={0.7} fill="#fff" />
        <circle cx={59.2} cy={48.8} r={0.7} fill="#fff" />
        <path d="M50 49 L48.5 57.5 L52 57.5" fill="none" {...THIN} />
        {/* Dignified Composed Expression */}
        <path d="M42.5 64.5 Q50 66 57.5 64.5" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      </>

    case "lee-hsien-loong":
      return <>
        {/* Iconic Signature Rose-Pink Button-Down Shirt */}
        <path d="M14 102 C17 82 32 76 50 76 C68 76 83 82 86 102 Z" fill="#e5a2b2" {...LINE} />
        <path d="M41 76 L50 92 L59 76" fill={SKIN_WARM} {...THIN} />
        <path d="M35 77 L46 91 L41 76 Z M65 77 L54 91 L59 76 Z" fill="#f2c4cf" {...THIN} />
        <line x1={50} y1={91} x2={50} y2={102} stroke="#b87484" strokeWidth={1.5} />
        <rect x={43} y={68} width={14} height={11} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={30} cy={52} rx={4.2} ry={6} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={70} cy={52} rx={4.2} ry={6} fill={SKIN_WARM} {...THIN} />
        {/* Warm Oval Face */}
        <path d="M31 38 C31 26 69 26 69 38 L67 59 C66 69 58 75 50 75 C42 75 34 69 33 59 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M55 38 L69 38 L67 59 C66 68 58 74 51 74 Z" fill={hatchUrl} opacity={0.2} />
        {/* Full Swept Silver-Grey Hair */}
        <path d="M29 43 C27 24 36 16 50 16 C64 16 73 24 71 43 C67 32 60 28 50 28 C40 28 33 32 29 43 Z" fill="#cfd4d8" {...LINE} />
        <path d="M36 23 Q50 19 64 23 M39 27 Q50 24 61 27" fill="none" stroke="#8c949c" strokeWidth={1.4} strokeLinecap="round" />
        {/* Thin Wire-Frame Spectacles */}
        <rect x={34} y={45} width={13} height={8.5} rx={3} fill="#ffffff" fillOpacity={0.24} stroke={GOLD} strokeWidth={1.7} />
        <rect x={53} y={45} width={13} height={8.5} rx={3} fill="#ffffff" fillOpacity={0.24} stroke={GOLD} strokeWidth={1.7} />
        <line x1={47} y1={48.5} x2={53} y2={48.5} stroke={GOLD} strokeWidth={1.7} />
        <circle cx={40.5} cy={49.2} r={2.1} fill={INK} />
        <circle cx={59.5} cy={49.2} r={2.1} fill={INK} />
        <path d="M50 50 L48.8 57 L51.8 57" fill="none" {...THIN} />
        {/* Warm Approachable Intellectual Smile */}
        <path d="M40 62.5 Q50 69.5 60 62.5" fill="none" stroke={INK} strokeWidth={2.3} strokeLinecap="round" />
      </>

    case "lawrence-wong":
      return <>
        {/* Crisp Modern White PAP Button-Down Shirt */}
        <path d="M15 102 C18 82 32 76 50 76 C68 76 82 82 85 102 Z" fill="#f7f4ec" {...LINE} />
        <path d="M41 76 L50 91 L59 76" fill={SKIN_WARM} {...THIN} />
        <path d="M36 77 L46 90 L41 76 Z M64 77 L54 90 L59 76 Z" fill="#e6dfd1" {...THIN} />
        <line x1={50} y1={90} x2={50} y2={102} stroke="#c8c0b0" strokeWidth={1.4} />
        <rect x={43} y={68} width={14} height={11} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={31} cy={52} rx={4} ry={5.8} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={69} cy={52} rx={4} ry={5.8} fill={SKIN_WARM} {...THIN} />
        {/* Youthful Composed Face */}
        <path d="M32 37 C32 26 68 26 68 37 L67 58 C66 68 58 75 50 75 C42 75 34 68 33 58 Z" fill={SKIN_LIGHT} {...LINE} />
        {/* Neatly Styled Short Dark Black Hair */}
        <path d="M29 42 C28 24 37 16 50 16 C63 16 72 24 71 42 C67 32 60 28 49 28 L42 31 C36 30 32 34 29 42 Z" fill={DARK} {...LINE} />
        {/* Signature Bold Dark Rectangular Glasses */}
        <rect x={33} y={44.5} width={14.5} height={9.5} rx={2.5} fill="#ffffff" fillOpacity={0.22} stroke={INK} strokeWidth={2.3} />
        <rect x={52.5} y={44.5} width={14.5} height={9.5} rx={2.5} fill="#ffffff" fillOpacity={0.22} stroke={INK} strokeWidth={2.3} />
        <line x1={47.5} y1={48.5} x2={52.5} y2={48.5} stroke={INK} strokeWidth={2.3} />
        <circle cx={40.5} cy={49.3} r={2.2} fill={INK} />
        <circle cx={59.5} cy={49.3} r={2.2} fill={INK} />
        <path d="M50 50.5 L48.8 57 L51.6 57" fill="none" {...THIN} />
        {/* Friendly Composed Smile */}
        <path d="M40.5 62.5 Q50 69.5 59.5 62.5 Z" fill="#ffffff" {...THIN} />
      </>

    case "k-j-u":
      return <>
        {/* Iconic Buttoned High-Collar Dark Charcoal Mao Tunic + Red Pin */}
        <path d="M11 102 C14 81 30 76 50 76 C70 76 86 81 89 102 Z" fill={DARK} {...LINE} />
        <path d="M38 75 L38 83 Q50 86 62 83 L62 75" fill={DARK_MID} {...LINE} />
        <line x1={50} y1={84} x2={50} y2={102} stroke={INK} strokeWidth={2} />
        <circle cx={50} cy={90} r={1.6} fill={GOLD} />
        <circle cx={50} cy={97} r={1.6} fill={GOLD} />
        <rect x={63} y={88} width={6} height={4.2} rx={0.8} fill={RED} {...THIN} />
        <ellipse cx={28} cy={54} rx={4.2} ry={5.8} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={72} cy={54} rx={4.2} ry={5.8} fill={SKIN_WARM} {...THIN} />
        {/* Broad Round Cheeks Face */}
        <path d="M29 40 C29 30 71 30 71 40 L72 58 C72 71 63 77 50 77 C37 77 28 71 28 58 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M56 40 L71 40 L72 58 C72 70 63 76 51 76 Z" fill={hatchUrl} opacity={0.22} />
        {/* Unmistakable High-Fade Trapezoidal Flat-Top Haircut */}
        <path d="M28 38 L24 17 C33 14 67 14 76 17 L72 38 C64 31 58 29 50 29 C42 29 36 31 28 38 Z" fill={DARK} {...LINE} />
        <path d="M32 21 Q50 18 68 21" fill="none" stroke={CREAM} strokeWidth={1.3} opacity={0.3} strokeLinecap="round" />
        {/* Stoic Squinting Gaze & Composed Slight Smirk */}
        <path d="M35 45 L46 46.5 M65 45 L54 46.5" stroke={INK} strokeWidth={2.3} strokeLinecap="round" />
        <path d="M36 50.5 Q41 48.5 45.5 50.5 M54.5 50.5 Q59 48.5 64 50.5" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
        <path d="M50 51 L48.5 58 Q50 59.5 52 58" fill="none" {...THIN} />
        <path d="M43 65.5 Q50 67.5 57 65" fill="none" stroke={INK} strokeWidth={2.3} strokeLinecap="round" />
      </>

    case "vladimir-putin":
      return <>
        {/* Dark Suit + Crisp Silver-Slate Tie */}
        <path d="M14 102 C17 82 32 76 50 76 C68 76 83 82 86 102 Z" fill={DARK} {...LINE} />
        <polygon points="39,76 50,98 61,76" fill={CREAM} {...THIN} />
        <polygon points="47,79 53,79 54,100 50,102 46,100" fill="#526578" {...THIN} />
        <rect x={43} y={68} width={14} height={11} rx={4} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={30} cy={52} rx={4} ry={6} fill={SKIN_WARM} {...THIN} />
        <ellipse cx={70} cy={52} rx={4} ry={6} fill={SKIN_WARM} {...THIN} />
        {/* High-Forehead Sculpted Head */}
        <path d="M31 43 C31 23 39 19 50 19 C61 19 69 23 69 43 L67 59 C66 69 58 75 50 75 C42 75 34 69 33 59 Z" fill={SKIN_LIGHT} {...LINE} />
        <path d="M55 23 C63 25 69 30 69 43 L67 59 C66 68 58 74 51 74 Z" fill={hatchUrl} opacity={0.26} />
        {/* Thinning Pale Side-Hair */}
        <path d="M30 43 C29 31 32 24 38 22 C35 28 34 34 33 42 Z M70 43 C71 31 68 24 62 22 C65 28 66 34 67 42 Z" fill="#c7b58b" {...THIN} />
        {/* Narrow Steely Icy Poker Stare */}
        <path d="M36 45 L46 46.5 M64 45 L54 46.5" stroke={INK} strokeWidth={2.3} strokeLinecap="round" />
        <ellipse cx={41.5} cy={49.5} rx={3.5} ry={1.8} fill="#ffffff" {...THIN} />
        <ellipse cx={58.5} cy={49.5} rx={3.5} ry={1.8} fill="#ffffff" {...THIN} />
        <circle cx={41.5} cy={49.5} r={1.6} fill={INK} />
        <circle cx={58.5} cy={49.5} r={1.6} fill={INK} />
        <path d="M50 49 L48.5 57.5 L51.8 57.5" fill="none" {...THIN} />
        <line x1={43} y1={64.5} x2={57} y2={64.5} stroke={INK} strokeWidth={2.3} strokeLinecap="round" />
      </>

    // ─── ICONIC POKÉMON (8) ─────────────────────────────────────────────────
    case "slowpoke":
      return <>
        <path d="M18 102 C20 79 34 73 50 73 C66 73 80 79 82 102 Z" fill="#e898a8" {...LINE} />
        <circle cx={26} cy={32} r={10.5} fill="#e898a8" {...LINE} />
        <path d="M23 32 C23 28.5 28 28.5 28 32 C28 34.5 25 35 24 33" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        <circle cx={74} cy={32} r={10.5} fill="#e898a8" {...LINE} />
        <path d="M77 32 C77 28.5 72 28.5 72 32 C72 34.5 75 35 76 33" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        <ellipse cx={50} cy={53} rx={31} ry={27} fill="#e898a8" {...LINE} />
        <path d="M50 26 A31 27 0 0 1 81 53 A31 27 0 0 1 50 80 Z" fill={hatchUrl} opacity={0.22} />
        {/* Tiny Royal Deck Court Crown on Slowpoker's Mascot */}
        <polygon points="39,27 41,16 46,22 50,14 54,22 59,16 61,27" fill={GOLD} {...THIN} />
        {/* Huge Vacant White Eyes */}
        <circle cx={36.5} cy={46} r={8.8} fill="#ffffff" {...LINE} />
        <circle cx={63.5} cy={46} r={8.8} fill="#ffffff" {...LINE} />
        <circle cx={35.5} cy={46.2} r={2.1} fill={INK} />
        <circle cx={64.5} cy={46.2} r={2.1} fill={INK} />
        {/* Cream Snout & Derpy Fangs */}
        <ellipse cx={50} cy={64} rx={25} ry={15} fill="#f7ead0" {...LINE} />
        <circle cx={43.5} cy={57} r={1.4} fill={INK} />
        <circle cx={56.5} cy={57} r={1.4} fill={INK} />
        <path d="M35 64 Q50 76 65 64 Q50 67 35 64 Z" fill={RED} {...THIN} />
        <polygon points="40,65 43,69 45.5,65.5" fill="#ffffff" stroke={INK} strokeWidth={1.2} />
        <polygon points="60,65 57,69 54.5,65.5" fill="#ffffff" stroke={INK} strokeWidth={1.2} />
      </>

    case "pikachu":
      return <>
        <polygon points="75,78 86,62 79,62 88,48 76,56 81,56 71,72" fill="#f0c659" {...THIN} />
        <path d="M22 102 C25 81 36 77 50 77 C64 77 75 81 78 102 Z" fill="#f0c659" {...LINE} />
        <path d="M32 42 C24 30 16 18 14 12 C22 14 33 22 41 36 Z" fill="#f0c659" {...LINE} />
        <path d="M14 12 C19 13 24 16 28 21 L20 26 C17 20 15 15 14 12 Z" fill={INK} />
        <path d="M68 42 C76 30 84 18 86 12 C78 14 67 22 59 36 Z" fill="#f0c659" {...LINE} />
        <path d="M86 12 C81 13 76 16 72 21 L80 26 C83 20 85 15 86 12 Z" fill={INK} />
        <path d="M23 58 C23 39 34 32 50 32 C66 32 77 39 77 58 C77 73 66 81 50 81 C34 81 23 73 23 58 Z" fill="#f0c659" {...LINE} />
        <path d="M51 32 C66 32 77 39 77 58 C77 73 66 81 50 81 Z" fill={hatchUrl} opacity={0.22} />
        <circle cx={38.5} cy={52.5} r={5.2} fill={INK} />
        <circle cx={61.5} cy={52.5} r={5.2} fill={INK} />
        <circle cx={40.3} cy={50.7} r={2} fill="#ffffff" />
        <circle cx={63.3} cy={50.7} r={2} fill="#ffffff" />
        <circle cx={29.5} cy={63.5} r={6.2} fill="#cc4444" {...THIN} />
        <circle cx={70.5} cy={63.5} r={6.2} fill="#cc4444" {...THIN} />
        <polygon points="48.5,57.5 51.5,57.5 50,59.5" fill={INK} />
        <path d="M42.5 63.5 Q46.5 67 50 63.5 Q53.5 67 57.5 63.5" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </>

    case "gengar":
      return <>
        <path d="M20 102 C18 82 20 68 23 54 L14 21 L34 33 L41 18 L47 28 L53 16 L59 28 L66 20 L66 33 L86 21 L77 54 C80 68 82 82 80 102 Z" fill="#7a5ea3" {...LINE} />
        <path d="M51 18 L66 33 L86 21 L77 54 C80 68 82 82 80 102 L50 102 Z" fill={hatchUrl} opacity={0.26} />
        <polygon points="28,45 46,53 33,56" fill={RED} {...THIN} />
        <polygon points="72,45 54,53 67,56" fill={RED} {...THIN} />
        <circle cx={38} cy={51.5} r={1.9} fill={INK} />
        <circle cx={62} cy={51.5} r={1.9} fill={INK} />
        <path d="M28 63 Q50 74 72 63 Q64 81 50 81 C36 81 28 73 28 63 Z" fill="#ffffff" {...LINE} />
        <line x1={39} y1={67} x2={39} y2={79} stroke={INK} strokeWidth={2} />
        <line x1={50} y1={69} x2={50} y2={81} stroke={INK} strokeWidth={2} />
        <line x1={61} y1={67} x2={61} y2={79} stroke={INK} strokeWidth={2} />
      </>

    case "snorlax":
      return <>
        {/* Huge Deep-Teal Round Body & Belly */}
        <path d="M10 102 C14 78 30 72 50 72 C70 72 86 78 90 102 Z" fill="#2b5868" {...LINE} />
        <path d="M24 102 C28 85 38 80 50 80 C62 80 72 85 76 102 Z" fill={CREAM} {...THIN} />
        {/* Pointed Triangular Ears */}
        <polygon points="22,40 20,17 39,28" fill="#2b5868" {...LINE} />
        <polygon points="78,40 80,17 61,28" fill="#2b5868" {...LINE} />
        {/* Big Round Head */}
        <ellipse cx={50} cy={53} rx={32} ry={28} fill="#2b5868" {...LINE} />
        <path d="M50 25 A32 28 0 0 1 82 53 A32 28 0 0 1 50 81 Z" fill={hatchUrl} opacity={0.25} />
        {/* Iconic Cream Heart/Peak Face Mask */}
        <path d="M24 55 C24 41 34 35 44 37 L50 42 L56 37 C66 35 76 41 76 55 C76 70 65 78 50 78 C35 78 24 70 24 55 Z" fill={CREAM} {...LINE} />
        {/* Peaceful Closed Sleeping Eyes */}
        <path d="M31 53 Q37.5 50.5 44 53 M56 53 Q62.5 50.5 69 53" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
        {/* Serene Smile + 2 Tiny Lower Tusks */}
        <path d="M38 65 Q50 71 62 65" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        <polygon points="41,66 43.5,62 46,67" fill="#ffffff" stroke={INK} strokeWidth={1.3} />
        <polygon points="59,66 56.5,62 54,67" fill="#ffffff" stroke={INK} strokeWidth={1.3} />
      </>

    case "charizard":
      return <>
        {/* Subtle Gold Flame Glow Behind */}
        <path d="M18 84 Q12 64 24 54 Q20 68 28 74 Z M82 84 Q88 64 76 54 Q80 68 72 74 Z" fill={GOLD} opacity={0.55} />
        {/* Neck & Cream Chest */}
        <path d="M20 102 C24 81 36 76 50 76 C64 76 76 81 80 102 Z" fill="#d96b38" {...LINE} />
        <path d="M37 102 C39 87 43 82 50 82 C57 82 61 87 63 102 Z" fill={CREAM} {...THIN} />
        {/* Twin Swept-Back Dragon Horns */}
        <path d="M36 33 L21 12 L46 26 Z" fill="#d96b38" {...LINE} />
        <path d="M64 33 L79 12 L54 26 Z" fill="#d96b38" {...LINE} />
        {/* Fierce Draconic Head & Snout */}
        <path d="M26 52 C26 32 36 25 50 25 C64 25 74 32 74 52 C74 68 65 79 50 79 C35 79 26 68 26 52 Z" fill="#d96b38" {...LINE} />
        <path d="M51 25 C64 25 74 32 74 52 C74 68 65 79 50 79 Z" fill={hatchUrl} opacity={0.25} />
        {/* Fierce Slanted Dragon Eyes */}
        <polygon points="31,42 46,48 34,52" fill="#5ec4b6" {...THIN} />
        <polygon points="69,42 54,48 66,52" fill="#5ec4b6" {...THIN} />
        <circle cx={40} cy={47.5} r={2} fill={INK} />
        <circle cx={60} cy={47.5} r={2} fill={INK} />
        {/* Nostrils & Confident Fangy Grin */}
        <circle cx={44} cy={58} r={1.6} fill={INK} />
        <circle cx={56} cy={58} r={1.6} fill={INK} />
        <path d="M33 65 Q50 74 67 65" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
        <polygon points="37,66.5 39.5,72 42.5,68" fill="#ffffff" stroke={INK} strokeWidth={1.3} />
        <polygon points="63,66.5 60.5,72 57.5,68" fill="#ffffff" stroke={INK} strokeWidth={1.3} />
      </>

    case "psyduck":
      return <>
        {/* Golden-Yellow Body */}
        <path d="M18 102 C22 80 35 74 50 74 C65 74 78 80 82 102 Z" fill="#e8bf4c" {...LINE} />
        {/* Iconic 3 Black Hair Tufts */}
        <path d="M50 25 L41 12 M50 25 L50 10 M50 25 L59 12" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
        {/* Round Yellow Head */}
        <ellipse cx={50} cy={51} rx={29} ry={26} fill="#e8bf4c" {...LINE} />
        <path d="M50 25 A29 26 0 0 1 79 51 A29 26 0 0 1 50 77 Z" fill={hatchUrl} opacity={0.22} />
        {/* Huge Baffled Wide White Eyes + Pinprick Pupils */}
        <circle cx={37} cy={44} r={9.2} fill="#ffffff" {...LINE} />
        <circle cx={63} cy={44} r={9.2} fill="#ffffff" {...LINE} />
        <circle cx={38} cy={44.5} r={1.9} fill={INK} />
        <circle cx={62} cy={44.5} r={1.9} fill={INK} />
        {/* Wide Pale-Cream Duck Bill */}
        <path d="M27 62 C27 53 38 50 50 50 C62 50 73 53 73 62 C73 72 64 78 50 78 C36 78 27 72 27 62 Z" fill={CREAM} {...LINE} />
        <circle cx={44.5} cy={56.5} r={1.4} fill={INK} />
        <circle cx={55.5} cy={56.5} r={1.4} fill={INK} />
        <path d="M35 66 Q50 70 65 66" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      </>

    case "eevee":
      return <>
        {/* Chestnut Body + Fluffy Cream Neck Mane Collar */}
        <path d="M18 102 C22 82 35 76 50 76 C65 76 78 82 82 102 Z" fill="#a87544" {...LINE} />
        <path d="M20 84 Q28 73 38 78 Q50 69 62 78 Q72 73 80 84 Q70 95 50 96 Q30 95 20 84 Z" fill={CREAM} {...LINE} />
        {/* Long Expressive Fox Ears */}
        <path d="M35 42 C24 30 16 18 17 11 C27 13 38 23 44 37 Z" fill="#a87544" {...LINE} />
        <path d="M23 18 C28 20 35 26 39 35 L33 38 C28 31 24 24 23 18 Z" fill="#4a311c" />
        <path d="M65 42 C76 30 84 18 83 11 C73 13 62 23 56 37 Z" fill="#a87544" {...LINE} />
        <path d="M77 18 C72 20 65 26 61 35 L67 38 C72 31 76 24 77 18 Z" fill="#4a311c" />
        {/* Cute Fox Head + Forehead Tuft */}
        <path d="M26 57 C26 40 36 33 50 33 C64 33 74 40 74 57 C74 71 64 78 50 78 C36 78 26 71 26 57 Z" fill="#a87544" {...LINE} />
        <path d="M44 34 L48 25 L52 33 L56 27 L57 35" fill="#a87544" {...THIN} />
        {/* Big Sparkling Eyes */}
        <ellipse cx={38.5} cy={53} rx={4.8} ry={5.8} fill={INK} />
        <ellipse cx={61.5} cy={53} rx={4.8} ry={5.8} fill={INK} />
        <circle cx={40} cy={50.5} r={2} fill="#ffffff" />
        <circle cx={63} cy={50.5} r={2} fill="#ffffff" />
        <polygon points="48.5,60 51.5,60 50,62" fill={INK} />
        <path d="M43 65.5 Q46.5 68.5 50 65.5 Q53.5 68.5 57 65.5" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      </>

    case "mewtwo":
      return <>
        {/* Sleek Shoulders + Iconic Coiled Psychic Neck Tube */}
        <path d="M18 102 C22 83 34 78 50 78 C66 78 78 83 82 102 Z" fill="#d8cfe3" {...LINE} />
        <path d="M35 76 C22 72 22 57 33 54" fill="none" stroke="#c3b4d4" strokeWidth={6} strokeLinecap="round" />
        <path d="M35 76 C22 72 22 57 33 54" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        <path d="M65 76 C78 72 78 57 67 54" fill="none" stroke="#c3b4d4" strokeWidth={6} strokeLinecap="round" />
        <path d="M65 76 C78 72 78 57 67 54" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
        <rect x={44} y={67} width={12} height={14} rx={4} fill="#cfc2de" {...THIN} />
        {/* Twin Blunt Squared Psychic Ear-Horns */}
        <path d="M34 36 L26 14 L38 14 L44 31 Z" fill="#d8cfe3" {...LINE} />
        <path d="M66 36 L74 14 L62 14 L56 31 Z" fill="#d8cfe3" {...LINE} />
        {/* Sculpted Psychic Feline Head */}
        <path d="M29 47 C29 31 38 27 50 27 C62 27 71 31 71 47 L67 61 C64 70 57 74 50 74 C43 74 36 70 33 61 Z" fill="#e2daf0" {...LINE} />
        <path d="M51 27 C62 27 71 31 71 47 L67 61 C64 69 57 74 50 74 Z" fill={hatchUrl} opacity={0.22} />
        {/* Intense Narrowed Glowing Purple Eyes */}
        <polygon points="32,45 46.5,50 35,54" fill="#9a5de8" {...THIN} />
        <polygon points="68,45 53.5,50 65,54" fill="#9a5de8" {...THIN} />
        <circle cx={40.5} cy={49.8} r={1.8} fill={INK} />
        <circle cx={59.5} cy={49.8} r={1.8} fill={INK} />
        {/* Calm Superior Poker Stare */}
        <path d="M43 63.5 Q50 62 57 63.5" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      </>
  }
}

export function PresetAvatarArt({ id }: { id: PresetAvatarId }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const preset = getPresetAvatar(id)
  const bgId = `av-bg-${id}-${uid}`
  const hatchId = `av-hatch-${id}-${uid}`
  const clipId = `av-clip-${id}-${uid}`

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      className="avatar-art"
      focusable="false"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={bgId} cx="50%" cy="44%" r="58%">
          <stop offset="0%" stopColor={GOLD} stopOpacity="0.34" />
          <stop offset="48%" stopColor={preset.bg} stopOpacity="0.92" />
          <stop offset="100%" stopColor="#0b100f" />
        </radialGradient>
        <pattern id={hatchId} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
          <line x1="0" y1="0" x2="0" y2="5" stroke="#101514" strokeWidth="1.6" />
        </pattern>
        <clipPath id={clipId}>
          <rect x="4" y="4" width="92" height="92" rx="13" />
        </clipPath>
      </defs>
      <rect x="0" y="0" width="100" height="100" rx="16" fill="#0d1412" />
      <rect x="2" y="2" width="96" height="96" rx="14" fill={`url(#${bgId})`} stroke={GOLD} strokeWidth="2.2" />
      <g clipPath={`url(#${clipId})`}>
        <circle cx="50" cy="48" r="35" fill={GOLD} opacity="0.13" />
        <g opacity="0.22" stroke={GOLD} strokeWidth="1">
          <line x1="50" y1="50" x2="0" y2="0" />
          <line x1="50" y1="50" x2="50" y2="0" />
          <line x1="50" y1="50" x2="100" y2="0" />
          <line x1="50" y1="50" x2="0" y2="50" />
          <line x1="50" y1="50" x2="100" y2="50" />
          <circle cx="50" cy="48" r="36" fill="none" strokeDasharray="2 3" />
        </g>
        {renderPortrait(id, `url(#${hatchId})`)}
      </g>
      <rect x="5.5" y="5.5" width="89" height="89" rx="11" fill="none" stroke={GOLD} strokeWidth="0.9" opacity="0.72" />
      <text x="11" y="21" fontFamily="Georgia, serif" fontSize="12" fontWeight="700" fill={GOLD}>
        {preset.suit}
      </text>
    </svg>
  )
}
