import { z } from "zod"

export const avatars = ["jade", "indigo", "gold", "rose", "sky", "plum"] as const
export const idSchema = z.uuid()
const publicPlayerIdSchema = z.string().toUpperCase().regex(/^[0-9A-F]{8}$/)
export const recoverySchema = z.object({
  code: z.string().trim().regex(/^[0-9A-Fa-f]{8}-[A-Za-z0-9_-]{32}$/,
    "Paste the full private recovery code from Save ID. The public ID alone cannot restore a profile."),
})
export const playerReferenceSchema = z.string().trim().pipe(z.union([idSchema, publicPlayerIdSchema]))
export const versionSchema = z.number().int().nonnegative()
export const roomCodeSchema = z.string().trim().toUpperCase().regex(/^[0-9A-F]{8}$/, "Enter an eight-character room code")
export const maxHandTimeSeconds = 600
export const defaultTimebank = { uses: 3, seconds: 20 } as const
export const maxTimebank = { uses: 99, seconds: 600 } as const
export const roomSettingsSchema = z.object({
  name: z.string().trim().min(1).max(40),
  capacity: z.number().int().min(2).max(9),
  startingChips: z.number().int().min(20).max(100_000),
  smallBlind: z.number().int().min(1),
  bigBlind: z.number().int().min(2),
  blindMode: z.enum(["fixed", "hands", "minutes"]).default("fixed"),
  blindInterval: z.number().int().min(1).max(10_000).default(10),
  idleMode: z.boolean().default(false),
  handTimeSeconds: z.number().int().min(1).max(maxHandTimeSeconds).nullable().default(null),
  timebank: z.object({
    uses: z.number().int().min(1).max(maxTimebank.uses).default(defaultTimebank.uses),
    seconds: z.number().int().min(1).max(maxTimebank.seconds).default(defaultTimebank.seconds),
  }).nullable().default(null),
}).refine(({ smallBlind, bigBlind, startingChips }) => smallBlind < bigBlind && bigBlind <= startingChips,
  "Use a small blind below the big blind, and a big blind within the starting stack")
  .refine(({ handTimeSeconds, timebank }) => handTimeSeconds === null || timebank === null,
    "Timebank is available with time per turn")

export const joinSchema = z.object({ code: roomCodeSchema })
export const profileSchema = z.object({
  name: z.string().trim().min(1).max(24),
  avatar: z.enum(avatars),
})
export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("fold") }),
  z.object({ type: z.literal("check") }),
  z.object({ type: z.literal("call") }),
  z.object({ type: z.literal("raise"), amount: z.number().int().positive().max(900_000) }),
  z.object({ type: z.literal("all_in") }),
])
export const actionRequestSchema = z.object({ id: idSchema, version: versionSchema, action: actionSchema })
export const timebankRequestSchema = z.object({ version: versionSchema })
export const historyQuerySchema = z.object({ before: z.coerce.number().int().positive().max(2_147_483_647) })

export type RoomSettings = z.infer<typeof roomSettingsSchema>
export type ProfileInput = z.infer<typeof profileSchema>

export const chatHistorySize = 100
export const chatTextLimit = 400
export const stickerCaptionLimit = 20
export const stickerColors = ["gold", "mint", "rose", "sky"] as const
export const stickerFaces = ["😎", "🤯", "🥶", "🤡", "🐟", "🦈", "🔥", "👑", "🍀", "💸", "🃏", "🎯"] as const
export const giphyIdSchema = z.string().regex(/^[a-zA-Z0-9]{1,64}$/, "Invalid GIPHY ID")
const messageText = (limit: number) => z.string().trim().min(1).max(limit)
  .regex(/^[^\u0000\ud800-\udfff]+$/u, "Invalid characters")
export const messageSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("text"), text: messageText(chatTextLimit) }),
  z.strictObject({ type: z.literal("gif"), id: giphyIdSchema }),
  z.strictObject({
    type: z.literal("sticker"), face: z.enum(stickerFaces), color: z.enum(stickerColors),
    caption: messageText(stickerCaptionLimit),
  }),
])
export const chatQuerySchema = z.object({ after: z.coerce.number().int().min(0).max(2_147_483_647).default(0) })
export type MessageContent = z.infer<typeof messageSchema>
