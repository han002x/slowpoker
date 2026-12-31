import * as Drawer from "@radix-ui/react-dialog"
import { MessageCircle, Send, Smile, Sticker, X } from "lucide-react"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import type { RoomMessage, RoomView } from "../../../shared/contracts"
import { chatHistorySize, chatTextLimit, stickerFaces } from "../../../shared/schemas"
import type { MessageContent } from "../../../shared/schemas"
import { Button, Dialog, ErrorText, Input } from "../../components/ui"
import { api, formatError } from "../../lib/api"
import { GifPicker, SharedGif } from "./GifPicker"
import { ChatSticker, StickerMaker } from "./StickerMaker"
import "./chat.css"

const emoji = ["😂", "🤣", "😍", "😭", "😅", "😬", "👍", "👏", "🙌", "🤝", "🙏", "💪", "❤️", "💯", "👀", "🎉",
  "♠️", "♥️", "♦️", "♣️", ...stickerFaces]
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })

function Message({ content }: { content: MessageContent }) {
  switch (content.type) {
    case "text": return <p dir="auto">{content.text}</p>
    case "gif": return <SharedGif id={content.id} />
    case "sticker": return <ChatSticker sticker={content} />
  }
}

// Mobile keyboards can shrink and pan the visual viewport without changing 100dvh.
function fitDrawer(node: HTMLDivElement) {
  const viewport = window.visualViewport
  if (!viewport) return
  const update = () => {
    node.style.bottom = Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + "px"
    node.style.maxHeight = Math.max(0, viewport.height - 12) + "px"
  }
  update()
  viewport.addEventListener("resize", update)
  viewport.addEventListener("scroll", update)
  return () => {
    viewport.removeEventListener("resize", update)
    viewport.removeEventListener("scroll", update)
  }
}

function DrawerHeader() {
  const start = useRef(0)
  const close = useRef<HTMLButtonElement>(null)
  return <header className="chat-drawer-header"
    onPointerDown={(event) => {
      if (!event.isPrimary || event.target instanceof Element && event.target.closest("button")) return
      start.current = event.clientY
      event.currentTarget.setPointerCapture(event.pointerId)
    }}
    onPointerUp={(event) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId) && event.clientY - start.current > 50) close.current?.click()
    }}>
    <Drawer.Title><MessageCircle size={18} /> Room chat</Drawer.Title>
    <Drawer.Close ref={close} className="icon-button" aria-label="Close chat"><X size={20} /></Drawer.Close>
  </header>
}

export function ChatPanel({ room, playerId, open, compact, onRead }: {
  room: RoomView; playerId: string; open: boolean; compact: boolean; onRead: (version: number) => void
}) {
  const path = `/rooms/${room.id}/messages`
  const [messages, setMessages] = useState<RoomMessage[]>([])
  const [sentVersion, setSentVersion] = useState(0)
  const [loadError, setLoadError] = useState("")
  const [sendError, setSendError] = useState("")
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState("")
  const [picker, setPicker] = useState<"emoji" | "gif" | "sticker" | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const version = messages.at(-1)?.version ?? 0
  const latest = Math.max(sentVersion, room.chatVersion)
  const needsMessages = open && version < latest && !loadError

  useEffect(() => {
    if (!needsMessages) return
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)])
    api<RoomMessage[]>(`${path}?after=${version}`, { signal }).then((next) => {
      if (controller.signal.aborted) return
      setMessages((previous) => previous.concat(next).slice(-chatHistorySize))
      onRead(next.at(-1)?.version ?? version)
    }).catch((error) => {
      if (!controller.signal.aborted) setLoadError(formatError(error))
    })
    return () => controller.abort()
  }, [needsMessages, path, version, onRead])

  useLayoutEffect(() => {
    if (!open) follow.current = true
    if (log.current && follow.current) log.current.scrollTop = log.current.scrollHeight
  }, [version, open, picker])

  async function send(content: MessageContent) {
    if (busy) return
    setBusy(true)
    setSendError("")
    try {
      const result = await api<{ version: number }>(path, {
        method: "POST", body: content, signal: AbortSignal.timeout(10_000),
      })
      follow.current = true
      setSentVersion(result.version)
      setLoadError("")
      if (content.type === "text") setDraft("")
      setPicker(null)
    } catch (error) {
      setSendError(error instanceof Error && error.name === "TimeoutError"
        ? "Send timed out. Check the chat before retrying." : formatError(error))
    } finally {
      setBusy(false)
    }
  }

  function insertEmoji(value: string) {
    const field = input.current!
    const start = field.selectionStart ?? draft.length
    const next = draft.slice(0, start) + value + draft.slice(field.selectionEnd ?? start)
    if (next.length > chatTextLimit) return
    setDraft(next)
    field.focus()
    requestAnimationFrame(() => field.setSelectionRange(start + value.length, start + value.length))
  }

  const modal = picker === "gif" || picker === "sticker"
  const content = <>
    <div className="chat-log" role="log" aria-label="Messages" tabIndex={0} ref={log}
      onScroll={({ currentTarget: el }) => { follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32 }}>
      {!messages.length && !loadError && <p className="muted">{latest ? "Loading messages…" : "Say hello to the table."}</p>}
      {open && messages.map((message) => {
        const own = message.playerId === playerId
        const author = room.members.find((member) => member.id === message.playerId)
        return <div className="chat-message" data-own={own} key={message.version}>
          <div><strong>{own ? "You" : author?.name ?? "Player"}</strong>
            <time dateTime={message.sentAt}>{time.format(new Date(message.sentAt))}</time></div>
          <Message content={message.content} />
        </div>
      })}
    </div>
    {loadError && <div><ErrorText>{loadError}</ErrorText>
      <Button variant="outline" onClick={() => setLoadError("")}>Retry chat</Button></div>}
    {!modal && <ErrorText>{sendError}</ErrorText>}
    {picker === "emoji" && <div className="chat-emoji" role="group" aria-label="Emojis">
      {emoji.map((value) => <button key={value} disabled={busy} onClick={() => insertEmoji(value)}>{value}</button>)}
    </div>}
    <div className="chat-tools">
      <Button variant="ghost" aria-label="Emojis" aria-pressed={picker === "emoji"}
        onClick={() => setPicker(picker === "emoji" ? null : "emoji")}><Smile size={19} /></Button>
      <Button variant="ghost" disabled={busy} aria-label="GIPHY GIFs" onClick={() => setPicker("gif")}>GIF</Button>
      <Button variant="ghost" disabled={busy} aria-label="Custom stickers" onClick={() => setPicker("sticker")}><Sticker size={19} /></Button>
    </div>
    <form className="chat-compose" onSubmit={(event) => {
      event.preventDefault()
      if (draft.trim()) void send({ type: "text", text: draft })
    }}>
      <Input ref={input} aria-label="Message" maxLength={chatTextLimit} placeholder="Message…" value={draft}
        autoComplete="off" readOnly={busy} onChange={(event) => setDraft(event.target.value)} />
      <Button type="submit" aria-label="Send message" disabled={busy || !draft.trim()}><Send size={17} /></Button>
    </form>
    <Dialog open={modal && open} onOpenChange={() => { setPicker(null); setSendError("") }}
      title={picker === "gif" ? "Send a GIF" : "Custom stickers"}
      description={picker === "gif" ? "Choose a GIF from GIPHY for the table." : "Make a sticker or send one from this room."}>
      {picker === "gif" ? <GifPicker busy={busy} send={send} /> : <StickerMaker messages={messages} busy={busy} send={send} />}
      <ErrorText>{sendError}</ErrorText>
    </Dialog>
  </>

  if (compact) return <Drawer.Portal>
    <Drawer.Overlay className="dialog-overlay chat-overlay" />
    <Drawer.Content className="surface content-panel chat-panel chat-drawer" ref={fitDrawer}
      aria-describedby={undefined} onOpenAutoFocus={() => {
        if (log.current) log.current.scrollTop = log.current.scrollHeight
      }}>
      <DrawerHeader />
      {content}
    </Drawer.Content>
  </Drawer.Portal>

  return <section className="surface content-panel chat-panel" aria-label="Room chat" hidden={!open}>
    <h2><MessageCircle size={17} /> Room chat</h2>
    {content}
  </section>
}
