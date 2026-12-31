import * as Dialog from "@radix-ui/react-dialog"
import { ArrowUp, MessagesSquare, Smile, Sticker, X } from "lucide-react"
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { Member, RoomMessage } from "../../../shared/contracts"
import { chatTextLimit, stickerFaces } from "../../../shared/schemas"
import type { MessageContent } from "../../../shared/schemas"
import { Avatar, Button, Dialog as PickerDialog, ErrorText } from "../../components/ui"
import { formatError } from "../../lib/api"
import { GifPicker, SharedGif } from "./GifPicker"
import { ChatSticker, StickerMaker } from "./StickerMaker"

const emoji = ["😂", "🤣", "😍", "😭", "😅", "😬", "👍", "👏", "🙌", "🤝", "🙏", "💪", "❤️", "💯", "👀", "🎉",
  "♠️", "♥️", "♦️", "♣️", ...stickerFaces]
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })

function MessageBody({ content }: { content: MessageContent }) {
  switch (content.type) {
    case "text": return <p dir="auto">{content.text}</p>
    case "gif": return <SharedGif id={content.id} />
    case "sticker": return <ChatSticker sticker={content} />
  }
}

export function useUnreadMessages(roomId: string, playerId: string, messages: RoomMessage[], open: boolean) {
  const key = `slowpoker.chat.${roomId}.${playerId}`
  const [read, setRead] = useState(() => {
    try { return Number(sessionStorage.getItem(key)) || 0 } catch { return 0 }
  })
  const latest = messages.at(-1)?.version ?? 0
  useEffect(() => {
    if (!open || latest <= read) return
    function markRead() {
      if (document.hidden) return
      setRead(latest)
      try { sessionStorage.setItem(key, String(latest)) } catch { /* Keep the in-memory count. */ }
    }
    markRead()
    document.addEventListener("visibilitychange", markRead)
    return () => document.removeEventListener("visibilitychange", markRead)
  }, [key, open, latest, read])
  return messages.filter((message) => message.version > read && message.playerId !== playerId).length
}

// Mobile keyboards can shrink and pan the visual viewport without resizing the layout viewport.
function fitDrawer(sheet: HTMLDivElement | null) {
  const viewport = window.visualViewport
  if (!sheet || !viewport) return
  const fit = () => {
    sheet.style.maxHeight = `${Math.max(0, viewport.height - 12)}px`
    sheet.style.bottom = `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`
  }
  fit()
  viewport.addEventListener("resize", fit)
  viewport.addEventListener("scroll", fit)
  return () => {
    viewport.removeEventListener("resize", fit)
    viewport.removeEventListener("scroll", fit)
  }
}

export function RoomChat({ open, drawer, yourTurn, members, playerId, messages, send, presence }: {
  open: boolean
  drawer: boolean
  yourTurn: boolean
  members: Member[]
  playerId: string
  messages: RoomMessage[]
  send: (content: MessageContent) => Promise<void>
  presence: React.ReactNode
}) {
  const [draft, setDraft] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [picker, setPicker] = useState<"emoji" | "gif" | "sticker" | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const swipeStart = useRef(0)
  const closeButton = useRef<HTMLButtonElement>(null)
  const follow = useRef(true)
  const attachLog = useCallback((log: HTMLDivElement | null) => {
    thread.current = log
    follow.current = true
    if (log) log.scrollTop = log.scrollHeight
  }, [])
  const latest = messages.at(-1)?.version

  useLayoutEffect(() => {
    const log = thread.current
    if (log && follow.current) log.scrollTop = log.scrollHeight
  }, [latest, picker])

  async function submitContent(content: MessageContent) {
    if (pending) return
    setPending(true)
    setError("")
    try {
      follow.current = true
      await send(content)
      if (content.type === "text") setDraft("")
      setPicker(null)
    } catch (error) {
      setError(error instanceof Error && error.name === "TimeoutError"
        ? "Send timed out. Check the chat before retrying." : formatError(error))
    } finally {
      setPending(false)
    }
  }

  function insertEmoji(value: string) {
    const field = input.current
    if (!field) return
    const start = field.selectionStart ?? draft.length
    const next = draft.slice(0, start) + value + draft.slice(field.selectionEnd ?? start)
    if (next.length > chatTextLimit) return
    setDraft(next)
    field.focus()
    requestAnimationFrame(() => field.setSelectionRange(start + value.length, start + value.length))
  }

  if (!open) return null
  const modal = picker === "gif" || picker === "sticker"
  const heading = drawer ? (
    <header
      className="chat-heading chat-drawer-header"
      onPointerDown={(event) => {
        if (!event.isPrimary || event.target instanceof Element && event.target.closest("button")) return
        swipeStart.current = event.clientY
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId) && event.clientY - swipeStart.current > 50) {
          closeButton.current?.click()
        }
      }}
    >
      <MessagesSquare size={17} />
      <Dialog.Title>Room chat</Dialog.Title>
      {presence}
      <Dialog.Close ref={closeButton} className="icon-button" aria-label="Close chat"><X size={18} /></Dialog.Close>
    </header>
  ) : (
    <div className="chat-heading">
      <MessagesSquare size={17} />
      <h2>Room chat</h2>
      {presence}
    </div>
  )

  const content = <>
    {heading}
    {drawer && yourTurn && <Dialog.Close className="chat-turn">Your turn · Back to table</Dialog.Close>}
    <div className="chat-thread" ref={attachLog} role="log" aria-label="Room messages" tabIndex={0}
      onScroll={({ currentTarget: log }) => { follow.current = log.scrollHeight - log.scrollTop - log.clientHeight < 24 }}>
      {!messages.length && <p className="muted">Start the conversation. Everyone seated in this room can read your messages.</p>}
      {messages.map((message) => {
        const member = members.find((player) => player.id === message.playerId)
        const own = message.playerId === playerId
        return <article key={message.version} className={own ? "chat-own" : ""}>
          {member && <Avatar player={member} />}
          <div>
            <div className="chat-author"><strong>{own ? "You" : member?.name ?? "Player"}</strong>
              <time dateTime={message.sentAt}>{time.format(new Date(message.sentAt))}</time>
            </div>
            <MessageBody content={message.content} />
          </div>
        </article>
      })}
    </div>
    {!modal && <ErrorText>{error}</ErrorText>}
    {picker === "emoji" && <div className="chat-emoji" role="group" aria-label="Emojis">
      {emoji.map((value) => <button type="button" key={value} disabled={pending} onClick={() => insertEmoji(value)}>{value}</button>)}
    </div>}
    <div className="chat-tools">
      <Button variant="ghost" aria-label="Emojis" aria-pressed={picker === "emoji"}
        onClick={() => setPicker(picker === "emoji" ? null : "emoji")}><Smile size={19} /></Button>
      <Button variant="ghost" disabled={pending} aria-label="GIPHY GIFs" onClick={() => setPicker("gif")}>GIF</Button>
      <Button variant="ghost" disabled={pending} aria-label="Custom stickers" onClick={() => setPicker("sticker")}><Sticker size={19} /></Button>
    </div>
    <form className="chat-compose" onSubmit={(event) => {
      event.preventDefault()
      if (draft.trim()) void submitContent({ type: "text", text: draft })
    }}>
      <input ref={input} value={draft} onChange={(event) => setDraft(event.target.value)} readOnly={pending} maxLength={chatTextLimit}
        aria-label="Message room" placeholder="Message room…" autoComplete="off" />
      <Button type="submit" aria-label="Send message" disabled={pending || !draft.trim()}><ArrowUp size={19} /></Button>
    </form>
    <PickerDialog open={modal && open} onOpenChange={(next) => { if (!next) { setPicker(null); setError("") } }}
      title={picker === "gif" ? "Send a GIF" : "Custom stickers"}
      description={picker === "gif" ? "Choose a GIF from GIPHY for the table." : "Make a sticker or send one from this room."}>
      {picker === "gif"
        ? <GifPicker busy={pending} send={(gif) => void submitContent(gif)} />
        : <StickerMaker messages={messages} busy={pending} send={(sticker) => void submitContent(sticker)} />}
      <ErrorText>{error}</ErrorText>
    </PickerDialog>
  </>

  if (!drawer) return <section className="surface room-chat" aria-label="Room chat">{content}</section>
  return <Dialog.Portal>
    <Dialog.Overlay className="dialog-overlay chat-overlay" />
    <Dialog.Content ref={fitDrawer} className="surface room-chat chat-drawer" aria-describedby={undefined}>
      {content}
    </Dialog.Content>
  </Dialog.Portal>
}
