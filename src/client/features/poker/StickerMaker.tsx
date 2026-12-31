import { useState } from "react"
import type { RoomMessage } from "../../../shared/contracts"
import { stickerCaptionLimit, stickerColors, stickerFaces } from "../../../shared/schemas"
import type { MessageContent } from "../../../shared/schemas"
import { Button, Input } from "../../components/ui"

type Sticker = Extract<MessageContent, { type: "sticker" }>

export function ChatSticker({ sticker }: { sticker: Sticker }) {
  return <span className="chat-sticker" data-color={sticker.color}>
    <span>{sticker.face}</span><strong dir="auto">{sticker.caption}</strong>
  </span>
}

export function StickerMaker({ messages, busy, send }: {
  messages: RoomMessage[]; busy: boolean; send: (content: Sticker) => void
}) {
  const [face, setFace] = useState<Sticker["face"]>("😎")
  const [color, setColor] = useState<Sticker["color"]>("gold")
  const [caption, setCaption] = useState("Nice hand!")
  const sticker: Sticker = { type: "sticker", face, color, caption: caption.trim() }
  const recent = new Map<string, Sticker>()
  for (const { content } of messages.slice().reverse()) {
    if (content.type === "sticker") recent.set(JSON.stringify(content), content)
    if (recent.size === 6) break
  }

  return <>
    <form className="form-grid sticker-maker" onSubmit={(event) => {
      event.preventDefault()
      if (sticker.caption) send(sticker)
    }}>
      <ChatSticker sticker={sticker} />
      <label>Caption<Input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={stickerCaptionLimit} /></label>
      <div className="sticker-faces" role="group" aria-label="Sticker face">
        {stickerFaces.map((value) => <button type="button" key={value} aria-pressed={face === value}
          onClick={() => setFace(value)}>{value}</button>)}
      </div>
      <div className="sticker-colors" role="group" aria-label="Sticker color">
        {stickerColors.map((value) => <button type="button" aria-label={value} key={value} data-color={value}
          aria-pressed={color === value} onClick={() => setColor(value)} />)}
      </div>
      <Button type="submit" disabled={busy || !sticker.caption}>Send sticker</Button>
    </form>
    {recent.size > 0 && <div className="recent-stickers" role="group" aria-label="Recent room stickers">
      {[...recent].map(([key, item]) => <button key={key} onClick={() => send(item)} disabled={busy}>
        <ChatSticker sticker={item} />
      </button>)}
    </div>}
  </>
}
