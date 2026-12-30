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
  "brad-owen",
  "tom-dwan",
  "maria-ho",
  "rampage",
  // Modern world leaders (8)
  "barack-obama",
  "donald-trump",
  "xi-jinping",
  "narendra-modi",
  "emmanuel-macron",
  "volodymyr-zelenskyy",
  "angela-merkel",
  "vladimir-putin",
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
  { id: "brad-owen", name: "Brad Owen", shortName: "Brad Owen", category: "poker", suit: "♦", bg: "#123a3c" },
  { id: "tom-dwan", name: "Tom Dwan", shortName: "Tom Dwan", category: "poker", suit: "♣", bg: "#2d1b42" },
  { id: "maria-ho", name: "Maria Ho", shortName: "Maria Ho", category: "poker", suit: "♥", bg: "#4d1828" },
  { id: "rampage", name: "Ethan Rampage", shortName: "Rampage", category: "poker", suit: "♠", bg: "#3d2810" },
  // Modern world leaders
  { id: "barack-obama", name: "Barack Obama", shortName: "Obama", category: "leaders", suit: "♠", bg: "#132b4f" },
  { id: "donald-trump", name: "Donald Trump", shortName: "Trump", category: "leaders", suit: "♦", bg: "#4d1920" },
  { id: "xi-jinping", name: "Xi Jinping", shortName: "Xi Jinping", category: "leaders", suit: "♣", bg: "#4a151c" },
  { id: "narendra-modi", name: "Narendra Modi", shortName: "Modi", category: "leaders", suit: "♦", bg: "#452b10" },
  { id: "emmanuel-macron", name: "Emmanuel Macron", shortName: "Macron", category: "leaders", suit: "♠", bg: "#18294a" },
  { id: "volodymyr-zelenskyy", name: "Volodymyr Zelenskyy", shortName: "Zelenskyy", category: "leaders", suit: "♣", bg: "#1d3826" },
  { id: "angela-merkel", name: "Angela Merkel", shortName: "Merkel", category: "leaders", suit: "♥", bg: "#133b42" },
  { id: "vladimir-putin", name: "Vladimir Putin", shortName: "Putin", category: "leaders", suit: "♠", bg: "#1f2c3a" },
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
