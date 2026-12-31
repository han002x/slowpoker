import { ArrowRight, CirclePlus, Coins, KeyRound, Layers, LockKeyhole, UsersRound } from "lucide-react"
import { useEffect, useState } from "react"
import type { FormEvent, MouseEvent } from "react"
import { defaultTimebank, maxHandTimeSeconds, maxTimebank, roomCodeSchema, roomSettingsSchema } from "../../../shared/schemas"
import type { RoomSummary, RoomView } from "../../../shared/contracts"
import { Button, Dialog, ErrorText, Input } from "../../components/ui"
import { api, formatError } from "../../lib/api"
import { navigate } from "../../lib/navigation"
import { PlayerId } from "./PlayerId"

const tableStatus: Record<RoomSummary["status"], string> = {
  waiting: "Waiting",
  playing: "In progress",
  completed: "Completed",
}

export default function Lobby({ publicId, invite }: { publicId: string; invite?: string }) {
  const [create, setCreate] = useState(false)
  const [tournament, setTournament] = useState(false)
  const [handTime, setHandTime] = useState("")
  const [timebank, setTimebank] = useState(false)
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
      handTimeSeconds: handTime ? Number(handTime) : null,
      timebank: timebank ? {
        uses: Number(form.get("timebankUses")),
        seconds: Number(form.get("timebankSeconds")),
      } : null,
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

  const active = tables?.filter((table) => table.status === "playing") ?? []
  const resume = !invite && active.length > 0
  const createPanel = <article className="surface lobby-action">
    <div className="eyebrow"><CirclePlus size={16} /> Host a game</div>
    <div><h2>Create a room</h2><p className="muted">Set the blinds and invite friends.</p></div>
    <Button variant={invite || resume ? "outline" : "default"}
      onClick={() => { setError(""); setTournament(false); setHandTime(""); setTimebank(false); setCreate(true) }} disabled={pending !== null}>
      Create room <ArrowRight size={17} />
    </Button>
  </article>
  const joinPanel = <article className={`surface lobby-action${invite ? " lobby-primary" : ""}`}>
    <div className="eyebrow"><KeyRound size={16} /> {invite ? "Your invitation" : "Have a code?"}</div>
    <div><h2>{invite ? "Join a private room" : "Join a room"}</h2>
      {!invite && <p className="muted">Use the code from your host.</p>}</div>
    <form className="join-form" onSubmit={join}>
      <Input aria-label="Room code" placeholder="Room code" value={code} maxLength={8}
        autoCapitalize="characters" autoComplete="off" spellCheck={false}
        onChange={(event) => { setCode(event.currentTarget.value.toUpperCase()); setError("") }} required />
      <Button variant={invite ? "default" : "outline"} type="submit" disabled={pending !== null}>
        {pending === "join" ? "Joining…" : "Join room"} <ArrowRight size={16} />
      </Button>
    </form>
    {!create && <ErrorText>{error}</ErrorText>}
  </article>
  const orderedTables = tables ? [...active, ...tables.filter((table) => table.status !== "playing")] : []
  function openRoom(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    navigate(`/room/${id}`)
  }
  const tablePanel = <section className={`surface my-tables${resume ? " lobby-primary" : ""}`} aria-labelledby="my-tables-heading">
    <div className="my-tables-header">
      <h2 id="my-tables-heading" className="eyebrow"><Layers size={16} /> My tables</h2>
      {orderedTables.length > 0 && <span className="my-tables-count" aria-label={`${orderedTables.length} tables`}>{orderedTables.length}</span>}
    </div>
    {tablesError ? <>
      <ErrorText>{tablesError}</ErrorText>
      <Button variant="outline" onClick={() => {
        setTablesError("")
        setTablesAttempt((current) => current + 1)
      }}>Retry</Button>
    </> : tables === null ? <p className="muted">Loading your tables…</p>
      : orderedTables.length ? <ul className="my-tables-list" tabIndex={orderedTables.length > 4 ? 0 : undefined} aria-label="Your rooms">
        {orderedTables.map(({ id, name, status }) => <li key={id}>
          <a className={`my-table-link my-table-${status}`} href={`/room/${id}`} title={name} onClick={(event) => openRoom(event, id)}>
            <span className="my-table-dot" aria-hidden="true" />
            <strong className="my-table-name">{name}</strong>
            <span className="my-table-status">{tableStatus[status]}</span>
            <ArrowRight size={14} className="my-table-arrow" aria-hidden="true" />
          </a>
        </li>)}
      </ul> : <p className="muted">Tables you create or join will appear here.</p>}
  </section>

  return <main className="page lobby">
    <section className="lobby-hero">
      <div className="hero-copy">
        <span className="eyebrow"><span aria-hidden="true">♠</span> No-limit poker</span>
        <h1>Texas Hold’em<br /><em>with friends.</em></h1>
        <div className="hero-details">
          <span><UsersRound size={15} /> 2–9 players</span>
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
          <div className="brand-mark" />
          <span>A<br />♠</span>
        </div>
      </div>
    </section>
    <section className="surface lobby-player" aria-labelledby="player-id-heading">
      <h2 id="player-id-heading" className="eyebrow">Your player ID</h2>
      <PlayerId publicId={publicId} hint="Save your ID with a private recovery code to restore your game history." />
    </section>
    <div className={`lobby-actions${invite ? " has-invite" : ""}`}>
      {invite ? <>{joinPanel}{createPanel}{tablePanel}</>
        : resume ? <>{tablePanel}{joinPanel}{createPanel}</>
        : <>{createPanel}{joinPanel}{tablePanel}</>}
    </div>
    <Dialog open={create} onOpenChange={(open) => { setCreate(open); setError("") }} title="Create a room"
      description="Choose your table settings and share the invitation.">
      <form className="form-grid room-settings" onSubmit={createRoom}>
        <label>Room name<Input name="name" placeholder="Friday night poker" maxLength={40} required /></label>
        <div className="field-row">
          <label>Seats<select name="capacity" defaultValue="6">
            {[2, 3, 4, 5, 6, 7, 8, 9].map((seats) => <option key={seats} value={seats}>{seats} players</option>)}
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
        <div className="hand-time-field">
          <label>Player time per turn (seconds)
            <Input name="handTimeSeconds" type="number" min={1} max={maxHandTimeSeconds}
              value={handTime} onChange={(event) => setHandTime(event.currentTarget.value)}
              placeholder="Unlimited" required={timebank} aria-describedby="hand-time-note" />
          </label>
          <p id="hand-time-note" className="mode-note">
            Leave blank for unlimited time. When set, each player gets a fresh clock on every turn.
          </p>
        </div>
        <label className="idle-option">
          <input type="checkbox" checked={timebank} onChange={(event) => {
            const checked = event.target.checked
            setTimebank(checked)
            if (checked && !handTime) setHandTime("45")
          }} />
          <span>Timebank<small>Give each player a limited number of turn extensions per game. Requires a time per turn.</small></span>
        </label>
        {timebank && <div className="field-row">
          <label>Extensions per player
            <Input name="timebankUses" type="number" min={1} max={maxTimebank.uses} defaultValue={defaultTimebank.uses} required />
          </label>
          <label>Seconds per extension
            <Input name="timebankSeconds" type="number" min={1} max={maxTimebank.seconds} defaultValue={defaultTimebank.seconds} required />
          </label>
        </div>}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={pending !== null}>{pending ? "Creating…" : "Create room"} <ArrowRight size={17} /></Button>
      </form>
    </Dialog>
  </main>
}
