import { ArrowLeft, Check, Clipboard, Coins, Link2, LockKeyhole, Trophy, UsersRound } from "lucide-react"
import { useState } from "react"
import type { PlayerAction } from "../../../game/types"
import { Avatar, Button, ErrorText } from "../../components/ui"
import { chips, formatError } from "../../lib/api"
import { navigate } from "../../lib/navigation"
import { Controls } from "./Controls"
import { Table } from "./Table"
import { useRoom } from "./useRoom"

const actionLabel = (action: PlayerAction) => {
  switch (action.type) {
    case "fold": return "Folded"
    case "check": return "Checked"
    case "call": return "Called"
    case "all_in": return "Went all in"
    case "raise": return `Raised to ${chips.format(action.amount)}`
  }
}

export default function Room({ roomId, playerId }: { roomId: string; playerId: string }) {
  const { room, game, error, online, connection, refresh, start, submit } = useRoom(roomId, playerId)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState("")
  const [copied, setCopied] = useState(false)

  async function perform(operation: () => Promise<void>) {
    setBusy(true)
    setActionError("")
    try { await operation() } catch (error) { setActionError(formatError(error)) } finally { setBusy(false) }
  }

  if (!room) return <main className="page inner-page">
    {error ? <><ErrorText>{error}</ErrorText><Button variant="outline" onClick={() => void refresh()}>Retry</Button>
      <Button variant="ghost" onClick={() => navigate("/")}>Go to lobby</Button></>
      : <p className="muted" role="status">Opening private room…</p>}
  </main>

  const isHost = room.hostId === playerId
  const canStart = isHost && room.game?.status !== "playing"
  const invitation = `${window.location.origin}/?join=${room.code}`
  const connected = room.members.filter((player) => player.id === playerId || online.includes(player.id)).length
  return <main className="page inner-page room-page">
    <Button className="back-link" variant="ghost" onClick={() => navigate("/")}><ArrowLeft size={16} /> Lobby</Button>
    <div className="room-heading">
      <div className="page-heading">
        <span className="eyebrow"><LockKeyhole size={14} /> Private room</span>
        <h1>{room.name}</h1>
        <p className="room-meta muted">
          <span><Coins size={15} /> Blinds {room.smallBlind} / {room.bigBlind}</span>
          <span><UsersRound size={15} /> {room.members.length}/{room.capacity} seated</span>
        </p>
      </div>
      <Button variant="outline" onClick={() => navigate(`/rankings?room=${room.id}`)}><Trophy size={17} /> Room leaderboard</Button>
    </div>
    <ErrorText>{actionError || error}</ErrorText>
    <div className="room-grid">
      <div className="table-column">
        <Table game={game} members={room.members} playerId={playerId} online={online} />
        {game ? <Controls key={`${game.id}:${game.version}`} game={game} playerId={playerId} busy={busy}
          onAction={(action) => void perform(() => submit(game, action))} />
          : room.game ? <p className="muted" role="status">Loading the current hand…</p> : null}
        {canStart && <section className="surface controls">
          <div><h2>{room.game ? "Play another game" : "Start when everyone is ready"}</h2>
            <p className="muted">{room.members.length < 2 ? "At least two players need a seat." : "Everyone starts with the room’s configured stack."}</p></div>
          <Button disabled={busy || room.members.length < 2} onClick={() => void perform(start)}>
            {room.game ? "Start another game" : "Start game"}
          </Button>
        </section>}
        {!game && !isHost && !room.game && <section className="surface controls"><p className="muted">Waiting for the host to start the game.</p></section>}
      </div>
      <aside className="room-sidebar" aria-label="Room details">
        <section className="surface content-panel invite-panel">
          <h2><Link2 size={17} /> Invitation</h2>
          <div className="invite-code"><span className="muted">Room code</span><strong>{room.code}</strong></div>
          <Button variant="outline" className="invite-button" onClick={() => void perform(async () => {
            try {
              await navigator.clipboard.writeText(invitation)
              setCopied(true)
            } catch {
              setActionError("Copy the invitation address below.")
            }
          })}>{copied ? <Check size={16} /> : <Clipboard size={16} />}{copied ? "Link copied" : "Copy invite link"}</Button>
          <input className={actionError === "Copy the invitation address below." ? "input" : "sr-only"} tabIndex={actionError === "Copy the invitation address below." ? 0 : -1}
            aria-label="Invitation address" readOnly value={invitation} onFocus={(event) => event.currentTarget.select()} />
        </section>
        <section className="surface content-panel players-panel">
          <div className="players-heading">
            <h2>Players</h2><span className="presence"><span className={`live-dot ${connection}`} />
              {connection === "live" ? `${connected} online` : connection === "connecting" ? "Connecting…" : "Reconnecting…"}</span>
          </div>
          <ul className="players-list">
            {room.members.map((player) => <li key={player.id}>
              <Avatar player={player} online={player.id === playerId || online.includes(player.id)} />
              <span>{player.name}{player.id === playerId ? " (you)" : ""}</span>
              {player.id === room.hostId && <small>Host</small>}
            </li>)}
          </ul>
          <p className="muted seats-open">{room.capacity - room.members.length} open seats · {chips.format(room.startingChips)} starting chips</p>
        </section>
        {game && <section className="surface content-panel history-panel"><h2>Action history</h2>
          {game.actions.length ? <ol>
            {game.actions.map(({ playerId, action, hand, phase, automatic, version }) => <li key={version}>
              <span><strong>{game.players.find((player) => player.id === playerId)?.name}</strong><small>Hand {hand} · {phase}</small></span>
              <span>{actionLabel(action)}{automatic && <small>Timed out</small>}</span>
            </li>)}
          </ol> : <p className="muted">Actions will appear as players take their turns.</p>}
        </section>}
      </aside>
    </div>
  </main>
}
