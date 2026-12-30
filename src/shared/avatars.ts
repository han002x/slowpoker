export const monogramAvatars = ["jade", "indigo", "gold", "rose", "sky", "plum"] as const
export type MonogramAvatarId = (typeof monogramAvatars)[number]

export type PresetAvatarCategory = "poker" | "leaders" | "pokemon"
export type AvatarCategory = "all" | PresetAvatarCategory | "monograms"

export interface PresetAvatarDefinition {
  readonly id: PresetAvatarId
  readonly name: string
  readonly shortName: string
  readonly category: PresetAvatarCategory
  readonly suit: "♠" | "♥" | "♦" | "♣"
  readonly bg: string
}

export const presetAvatarIds = [
  // Poker influencers (8)
  "phil-hellmuth",
  "doyle-brunson",
  "daniel-negreanu",
  "phil-ivey",
  "tom-dwan",
  "garrett-adelstein",
  "patrik-antonius",
  "nik-airball",
  // Modern world leaders (8)
  "barack-obama",
  "donald-trump",
  "xi-jinping",
  "vladimir-putin",
  "lee-kuan-yew",
  "lee-hsien-loong",
  "lawrence-wong",
  "k-j-u",
  // Iconic Pokémon (8)
  "slowpoke",
  "pikachu",
  "gengar",
  "snorlax",
  "charizard",
  "psyduck",
  "eevee",
  "mewtwo",
] as const

export type PresetAvatarId = (typeof presetAvatarIds)[number]

export const avatars = [...monogramAvatars, ...presetAvatarIds] as const
export type AvatarId = (typeof avatars)[number]

export const presetAvatars: readonly PresetAvatarDefinition[] = [
  // Poker influencers
  { id: "phil-hellmuth", name: "Phil Hellmuth", shortName: "Hellmuth", category: "poker", suit: "♠", bg: "#4a1722" },
  { id: "doyle-brunson", name: "Doyle Brunson", shortName: "Doyle", category: "poker", suit: "♦", bg: "#123b2c" },
  { id: "daniel-negreanu", name: "Daniel Negreanu", shortName: "Negreanu", category: "poker", suit: "♣", bg: "#13294b" },
  { id: "phil-ivey", name: "Phil Ivey", shortName: "Phil Ivey", category: "poker", suit: "♠", bg: "#1d2938" },
  { id: "tom-dwan", name: "Tom Dwan", shortName: "Tom Dwan", category: "poker", suit: "♣", bg: "#2d1b42" },
  { id: "garrett-adelstein", name: "Garrett Adelstein", shortName: "Garrett", category: "poker", suit: "♠", bg: "#123a3c" },
  { id: "patrik-antonius", name: "Patrik Antonius", shortName: "Antonius", category: "poker", suit: "♥", bg: "#192e45" },
  { id: "nik-airball", name: "Nik Airball", shortName: "Airball", category: "poker", suit: "♦", bg: "#4d1822" },
  // Modern world leaders
  { id: "barack-obama", name: "Barack Obama", shortName: "Obama", category: "leaders", suit: "♠", bg: "#132b4f" },
  { id: "donald-trump", name: "Donald Trump", shortName: "Trump", category: "leaders", suit: "♦", bg: "#4d1920" },
  { id: "xi-jinping", name: "Xi Jinping", shortName: "Xi Jinping", category: "leaders", suit: "♣", bg: "#4a151c" },
  { id: "vladimir-putin", name: "Vladimir Putin", shortName: "Putin", category: "leaders", suit: "♠", bg: "#1f2c3a" },
  { id: "lee-kuan-yew", name: "Lee Kuan Yew", shortName: "LKY", category: "leaders", suit: "♦", bg: "#133b2e" },
  { id: "lee-hsien-loong", name: "Lee Hsien Loong", shortName: "LHL", category: "leaders", suit: "♣", bg: "#15334a" },
  { id: "lawrence-wong", name: "Lawrence Wong", shortName: "L. Wong", category: "leaders", suit: "♥", bg: "#3b1a2e" },
  { id: "k-j-u", name: "K** J*** U*", shortName: "K** J***", category: "leaders", suit: "♠", bg: "#25202b" },
  // Iconic Pokémon
  { id: "slowpoke", name: "Slowpoke", shortName: "Slowpoke", category: "pokemon", suit: "♥", bg: "#143c32" },
  { id: "pikachu", name: "Pikachu", shortName: "Pikachu", category: "pokemon", suit: "♣", bg: "#49191c" },
  { id: "gengar", name: "Gengar", shortName: "Gengar", category: "pokemon", suit: "♠", bg: "#3b2711" },
  { id: "snorlax", name: "Snorlax", shortName: "Snorlax", category: "pokemon", suit: "♦", bg: "#152c44" },
  { id: "charizard", name: "Charizard", shortName: "Charizard", category: "pokemon", suit: "♠", bg: "#4a1c14" },
  { id: "psyduck", name: "Psyduck", shortName: "Psyduck", category: "pokemon", suit: "♥", bg: "#133c44" },
  { id: "eevee", name: "Eevee", shortName: "Eevee", category: "pokemon", suit: "♣", bg: "#391f42" },
  { id: "mewtwo", name: "Mewtwo", shortName: "Mewtwo", category: "pokemon", suit: "♠", bg: "#2c1847" },
] as const

export const avatarCategoryTabs: readonly { readonly id: AvatarCategory; readonly label: string }[] = [
  { id: "all", label: "All" },
  { id: "poker", label: "Poker" },
  { id: "leaders", label: "Leaders" },
  { id: "pokemon", label: "Pokémon" },
  { id: "monograms", label: "Monograms" },
] as const

export const monogramLabels: Record<MonogramAvatarId, string> = {
  jade: "Jade",
  indigo: "Indigo",
  gold: "Gold",
  rose: "Rose",
  sky: "Sky",
  plum: "Plum",
}

const presetMap = new Map<string, PresetAvatarDefinition>(presetAvatars.map((avatar) => [avatar.id, avatar]))

export function isPresetAvatar(id: string): id is PresetAvatarId {
  return presetMap.has(id)
}

export function getPresetAvatar(id: PresetAvatarId): PresetAvatarDefinition {
  return presetMap.get(id)!
}

export function getAvatarLabel(id: AvatarId): string {
  const preset = presetMap.get(id)
  if (preset) return preset.name
  return monogramLabels[id as MonogramAvatarId] ?? id
}
