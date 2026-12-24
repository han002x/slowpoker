import { ArrowDownRight, ArrowRight, CirclePlus, Coins, LockKeyhole, UsersRound } from "lucide-react"
import { useState } from "react"
import type { FormEvent } from "react"
import type { Session } from "@supabase/supabase-js"
import { roomCodeSchema, roomSettingsSchema } from "../../../shared/schemas"
import type { RoomView } from "../../../shared/contracts"
import { PlayingCard } from "../../components/cards"
import { Button, Dialog, ErrorText, Input } from "../../components/ui"
import { api, formatError } from "../../lib/api"
import { openRoom } from "../../lib/navigation"

export default function Lobby({ ensureSession, playerId, invite }: {
  ensureSession: () => Promise<Session>; playerId?: string; invite?: string;
}) {
  const [create, setCreate] = useState(false)
  const [code, setCode] = useState(invite ?? "")
  const [pending, setPending] = useState<"join" | "create" | null>(null)
  const [error, setError] = useState("")
  const recent = playerId && localStorage.getItem(`slowpoker.room.${playerId}`)

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending("join")
    setError("")
    try {
      const roomCode = roomCodeSchema.parse(code)
      const session = await ensureSession()
      const room = await api<RoomView>("/rooms/join", { method: "POST", body: { code: roomCode } }, session.access_token)
      openRoom(room.id, session.user.id)
    } catch (error) {
      setError(error instanceof Error && error.name === "ZodError" ? "Enter an eight-character room code." : formatError(error))
    } finally {
      setPending(null)
    }
  }

  async function createRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending("create")
    setError("")
    const form = new FormData(event.currentTarget)
    const parsed = roomSettingsSchema.safeParse({
      name: form.get("name"),
      capacity: Number(form.get("capacity")),
      startingChips: Number(form.get("chips")),
      smallBlind: Number(form.get("smallBlind")),
      bigBlind: Number(form.get("bigBlind")),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      setPending(null)
      return
    }
    try {
      const session = await ensureSession()
      const room = await api<RoomView>("/rooms", { method: "POST", body: parsed.data }, session.access_token)
      openRoom(room.id, session.user.id)
    } catch (error) {
      setError(formatError(error))
    } finally {
      setPending(null)
    }
  }

  return <main className="page lobby">
    <section className="lobby-hero">
      <div className="hero-copy">
        <span className="eyebrow"><span className="live-dot" /> No-limit poker</span>
        <h1>Texas Hold’em<br /><em>with friends.</em></h1>
        <p>Host a table and share an invite, or enter a room code to join the game.</p>
        <div className="hero-details">
          <span><UsersRound size={15} /> 2–8 players</span>
          <span><LockKeyhole size={15} /> Invite only</span>
          <span><Coins size={15} /> Virtual chips</span>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <span className="hero-orbit orbit-one" /><span className="hero-orbit orbit-two" />
        <span className="hero-suit hero-spade">♠</span><span className="hero-suit hero-diamond">♦</span>
        <div className="preview-table"><div className="preview-line" /><div className="preview-line preview-line-inner" /></div>
        <div className="preview-card preview-card-first"><PlayingCard card="As" /></div>
        <div className="preview-card preview-card-second"><PlayingCard card="Kh" /></div>
        <div className="preview-chips"><i /><i /><i /></div>
        <div className="preview-chips preview-chips-light"><i /><i /></div>
        <span className="hero-suit hero-club">♣</span>
      </div>
    </section>
    <section className="lobby-actions" aria-label="Poker rooms">
      <article className="surface lobby-action">
        <div className="action-icon"><CirclePlus size={23} strokeWidth={1.6} /></div>
        <div><h2>Create a room</h2><p className="muted">Set the stakes, then invite your friends.</p></div>
        <Button onClick={() => { setError(""); setCreate(true) }} disabled={pending !== null}>
          Create room <ArrowRight size={17} />
        </Button>
      </article>
      <article className="surface lobby-action">
        <div className="action-icon action-icon-secondary"><ArrowDownRight size={23} strokeWidth={1.6} /></div>
        <div><h2>Join a room</h2><p className="muted">Enter the invite code from your host.</p></div>
        <form className="join-form" onSubmit={join}>
          <Input aria-label="Room code" placeholder="Room code" value={code} maxLength={8}
            onChange={(event) => setCode(event.currentTarget.value.toUpperCase())} required />
          <Button variant="outline" type="submit" disabled={pending !== null}>{pending === "join" ? "Joining…" : "Join room"} <ArrowRight size={17} /></Button>
        </form>
        {!create && <ErrorText>{error}</ErrorText>}
      </article>
    </section>
    {recent && <div className="recent-row">
      <Button variant="ghost" onClick={() => openRoom(recent, playerId!)}>Return to last room <ArrowRight size={16} /></Button>
    </div>}
    <Dialog open={create} onOpenChange={(open) => { setCreate(open); setError("") }} title="Create a room"
      description="Choose your table settings and share the invitation.">
      <form className="form-grid" onSubmit={createRoom}>
        <label>Room name<Input name="name" placeholder="Friday night poker" maxLength={40} required /></label>
        <div className="field-row">
          <label>Seats<select name="capacity" defaultValue="6">
            {[2, 3, 4, 5, 6, 7, 8].map((seats) => <option key={seats} value={seats}>{seats} players</option>)}
          </select></label>
          <label>Starting chips<Input name="chips" type="number" min="20" max="100000" defaultValue={1000} required /></label>
        </div>
        <div className="field-row">
          <label>Small blind<Input name="smallBlind" type="number" min="1" max="99999" defaultValue={5} required /></label>
          <label>Big blind<Input name="bigBlind" type="number" min="2" max="100000" defaultValue={10} required /></label>
        </div>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={pending !== null}>{pending ? "Creating…" : "Create room"} <ArrowRight size={17} /></Button>
      </form>
    </Dialog>
  </main>
}
