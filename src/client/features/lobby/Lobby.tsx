import { ArrowDownRight, ArrowRight, CirclePlus, Coins, Layers, LockKeyhole, UsersRound } from "lucide-react"
import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import { roomCodeSchema, roomSettingsSchema } from "../../../shared/schemas"
import type { RoomSummary, RoomView } from "../../../shared/contracts"
import { Button, Dialog, ErrorText, Input } from "../../components/ui"
import { api, formatError } from "../../lib/api"
import { navigate } from "../../lib/navigation"

const tableStatus: Record<RoomSummary["status"], string> = {
  waiting: "Waiting to start",
  playing: "In progress",
  completed: "Completed",
}

export default function Lobby({ invite }: { invite?: string }) {
  const [create, setCreate] = useState(false)
  const [tournament, setTournament] = useState(false)
  const [code, setCode] = useState(invite ?? "")
  const [pending, setPending] = useState<"join" | "create" | null>(null)
  const [error, setError] = useState("")
  const [tables, setTables] = useState<RoomSummary[] | null>(null)
  const [tablesError, setTablesError] = useState("")
  const [tablesAttempt, setTablesAttempt] = useState(0)

  useEffect(() => {
    let active = true
    void api<{ rooms: RoomSummary[] }>("/rooms").then(({ rooms }) => {
      if (active) setTables(rooms)
    }).catch((error: unknown) => { if (active) setTablesError(formatError(error)) })
    return () => { active = false }
  }, [tablesAttempt])

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending("join")
    setError("")
    try {
      const roomCode = roomCodeSchema.parse(code)
      const room = await api<RoomView>("/rooms/join", { method: "POST", body: { code: roomCode } })
      navigate(`/room/${room.id}`)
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
      blindMode: tournament ? form.get("blindMode") : "fixed",
      blindInterval: tournament ? Number(form.get("blindInterval")) : undefined,
      idleMode: form.has("idleMode"),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      setPending(null)
      return
    }
    try {
      const room = await api<RoomView>("/rooms", { method: "POST", body: parsed.data })
      navigate(`/room/${room.id}`)
    } catch (error) {
      setError(formatError(error))
    } finally {
      setPending(null)
    }
  }

  return <main className="page lobby">
    <section className="lobby-hero">
      <div className="hero-copy">
        <span className="eyebrow"><span aria-hidden="true">♠</span> No-limit poker</span>
        <h1>Texas Hold’em<br /><em>with friends.</em></h1>
        <p>Host a table and share an invite, or enter a room code to join the game.</p>
        <div className="hero-details">
          <span><UsersRound size={15} /> 2–8 players</span>
          <span><LockKeyhole size={15} /> Invite only</span>
          <span><Coins size={15} /> Virtual chips</span>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="mascot-card mascot-heart">
          <span>A<br />♥</span>
          <strong>♥</strong>
        </div>
        <div className="mascot-card mascot-spade">
          <span>A<br />♠</span>
          <img src="/slowpoke.jpg" width="250" height="250" alt="" />
          <span>A<br />♠</span>
        </div>
      </div>
    </section>
    <section className="lobby-actions" aria-label="Poker rooms">
      <article className="surface lobby-action">
        <div className="action-icon"><CirclePlus size={23} strokeWidth={1.6} /></div>
        <div><h2>Create a room</h2><p className="muted">Set the stakes, then invite your friends.</p></div>
        <Button onClick={() => { setError(""); setTournament(false); setCreate(true) }} disabled={pending !== null}>
          Create room <ArrowRight size={17} />
        </Button>
      </article>
      <article className="surface lobby-action">
        <div className="action-icon action-icon-secondary"><ArrowDownRight size={23} strokeWidth={1.6} /></div>
        <div><h2>Join a room</h2><p className="muted">Enter the invite code from your host.</p></div>
        <form className="join-form" onSubmit={join}>
          <Input aria-label="Room code" placeholder="Room code" value={code} maxLength={8}
            autoCapitalize="characters" autoComplete="off" spellCheck={false}
            onChange={(event) => setCode(event.currentTarget.value.toUpperCase())} required />
          <Button variant="outline" type="submit" disabled={pending !== null}>{pending === "join" ? "Joining…" : "Join room"} <ArrowRight size={17} /></Button>
        </form>
        {!create && <ErrorText>{error}</ErrorText>}
      </article>
    </section>
    <section className="surface content-panel my-tables" aria-labelledby="my-tables-heading">
      <h2 id="my-tables-heading"><span className="action-icon"><Layers size={22} strokeWidth={1.6} /></span>My tables</h2>
      {tablesError ? <>
        <ErrorText>{tablesError}</ErrorText>
        <Button variant="outline" onClick={() => {
          setTablesError("")
          setTablesAttempt((current) => current + 1)
        }}>Retry</Button>
      </> : tables === null ? <p className="muted" role="status">Loading your tables…</p>
        : tables.length ? <ul className="my-tables-list" tabIndex={0} aria-label="Your rooms">
          {tables.map(({ id, name, status }) => <li key={id}>
            <a href={`/room/${id}`}><strong>{name}</strong><ArrowRight size={16} aria-hidden="true" /></a>
            <span className="muted">{tableStatus[status]}</span>
          </li>)}
        </ul> : <p className="muted">Tables you create or join will appear here.</p>}
    </section>
    <Dialog open={create} onOpenChange={(open) => { setCreate(open); setError("") }} title="Create a room"
      description="Choose your table settings and share the invitation.">
      <form className="form-grid room-settings" onSubmit={createRoom}>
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
        <label className="room-mode">Game mode
          <select value={tournament ? "tournament" : "fixed"} onChange={(event) => setTournament(event.target.value === "tournament")}>
            <option value="fixed">Fixed blinds</option>
            <option value="tournament">Tournament</option>
          </select>
        </label>
        {tournament && <div className="tournament-fields">
          <div className="field-row">
            <label>Double blinds every<Input name="blindInterval" type="number" min="1" max="10000" defaultValue={10} required /></label>
            <label>Level unit<select name="blindMode" defaultValue="hands">
              <option value="hands">Hands</option>
              <option value="minutes">Minutes</option>
            </select></label>
          </div>
          <p className="muted mode-note">New blinds take effect on the next deal.</p>
        </div>}
        <label className="idle-option">
          <input type="checkbox" name="idleMode" />
          <span>Idle mode<small>Pause the clocks when the player whose turn it is leaves the table or switches tabs.</small></span>
        </label>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={pending !== null}>{pending ? "Creating…" : "Create room"} <ArrowRight size={17} /></Button>
      </form>
    </Dialog>
  </main>
}
