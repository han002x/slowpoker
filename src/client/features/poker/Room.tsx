import { Check, ChevronLeft, Clipboard, Clock3, Coins, History, Link2, MessagesSquare, Trophy, UsersRound } from "lucide-react"
import * as Dialog from "@radix-ui/react-dialog"
import { useState } from "react"
import { turnMs } from "../../../game/clocks"
import { ActionHistoryPanel } from "./ActionHistoryPanel"
import { ThemePicker } from "../../components/ThemePicker"
import { Avatar, Button, ErrorText } from "../../components/ui"
import { chips, formatError } from "../../lib/api"
import { navigate } from "../../lib/navigation"
import { Controls } from "./Controls"
import { RoomChat, useUnreadMessages } from "./RoomChat"
import { useCompact } from "./useCompact"
import { Table } from "./Table"
import { useRoom } from "./useRoom"
import { useRunout } from "./useRunout"
import "./chat.css"

export default function Room({ roomId, playerId }: { roomId: string; playerId: string }) {
  const { room, game, error, online, connection, refresh, start, submit, messages, sendMessage } = useRoom(roomId)
  const runout = useRunout(game, playerId)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState("")
  const [panel, setPanel] = useState<"players" | "invite" | null>(null)
  const [copied, setCopied] = useState(false)

  const compact = useCompact()
  const [chatOpen, setChatOpen] = useState(false)
  const unread = useUnreadMessages(roomId, playerId, messages, chatOpen)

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
  const interval = room.blindInterval === 1 ? room.blindMode.slice(0, -1) : `${room.blindInterval} ${room.blindMode}`
  const decisionTimeMs = room.handTimeSeconds == null ? turnMs : room.handTimeSeconds * 1000
  const playing = game && game.phase !== "completed"
  const inlineChat = chatOpen && !compact
  const chatLabel = <>
    <MessagesSquare size={17} /><span className="chat-label">Chat</span>
    {unread > 0 && <span className="chat-count">{unread}<span className="sr-only"> unread</span></span>}
  </>
  const presence = <span className="presence"><span className={`live-dot ${connection}`} />
    {connection === "live" ? `${connected} online` : connection === "connecting" ? "Connecting…" : "Reconnecting…"}</span>
  function showPanel(next: typeof panel) {
    setChatOpen(false)
    setPanel(next)
  }
  const content = <main className={`page inner-page room-page${playing ? " room-playing" : ""}`}>
    <div className="room-heading">
      <div className="page-heading">
        {playing && <a className="back-to-lobby" href="/" aria-label="Back to lobby"><ChevronLeft size={22} /></a>}
        <h1 title={room.name}>{room.name}</h1>
        <p className="room-meta muted">
          <span><Coins size={15} /> Blinds {chips.format(game?.smallBlind ?? room.smallBlind)} / {chips.format(game?.bigBlind ?? room.bigBlind)}</span>
          {room.blindMode !== "fixed" && <span className="positive"><Trophy size={15} />
            Tournament{game?.blindLevel ? ` · Level ${game.blindLevel}` : ""} · Blinds double every {interval}
          </span>}
          {room.handTimeSeconds != null && <span><Clock3 size={15} /> {room.handTimeSeconds}s per player each hand</span>}
          {room.idleMode && <span className="positive">Idle mode</span>}
          <span><UsersRound size={15} /> {room.members.length}/{room.capacity} seated</span>
          {playing && connection !== "live" && <span role="status">{connection === "connecting" ? "Connecting…" : "Reconnecting…"}</span>}
        </p>
      </div>
      {playing && <ThemePicker />}
      {compact ? <Dialog.Trigger className="button button-outline chat-trigger">{chatLabel}</Dialog.Trigger>
        : !playing && <Button variant="outline" className="chat-trigger" aria-pressed={chatOpen}
          onClick={() => setChatOpen(!chatOpen)}>{chatLabel}</Button>}
      <Button variant="outline" className="room-rankings" aria-label="Room leaderboard" title="Room leaderboard"
        onClick={() => navigate(`/rankings?room=${room.id}${room.blindMode !== "fixed" ? "&mode=tournament" : ""}`)}><Trophy size={17} /> <span>Standings</span></Button>
    </div>
    <ErrorText>{actionError || error}</ErrorText>
    <div className="room-grid">
      <div className="table-column">
        <Table game={game} members={room.members} playerId={playerId} online={online} runout={runout} decisionTimeMs={decisionTimeMs} />
        {game ? <Controls key={`${game.id}:${game.version}`} game={game} playerId={playerId} busy={busy} runout={runout} decisionTimeMs={decisionTimeMs}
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
      <aside className={`room-sidebar${inlineChat ? " chatting" : ""}`} aria-label="Room details">
        {playing && <div className="room-tabs" role="group" aria-label="Room panels">
          <Button variant="ghost" aria-pressed={!panel && !inlineChat} onClick={() => showPanel(null)}><History size={16} /> History</Button>
          {!compact && <Button variant="ghost" className="chat-trigger" aria-pressed={chatOpen}
            onClick={() => setChatOpen(!chatOpen)}>{chatLabel}</Button>}
          <Button variant="ghost" className="players-tab" aria-pressed={!inlineChat && panel === "players"} onClick={() => showPanel(!inlineChat && panel === "players" ? null : "players")}>
            <UsersRound size={16} /> Players ({room.members.length})
          </Button>
          <Button variant="ghost" aria-pressed={!inlineChat && panel === "invite"} onClick={() => showPanel(!inlineChat && panel === "invite" ? null : "invite")}>
            <Link2 size={16} /> Invite
          </Button>
        </div>}
        <RoomChat open={chatOpen} drawer={compact} yourTurn={Boolean(game?.legal)} members={room.members}
          playerId={playerId} messages={messages} send={sendMessage} presence={presence} />
        {game && <div className="history-slot" hidden={inlineChat || Boolean(playing && panel)}><ActionHistoryPanel key={game.id} game={game} /></div>}
        <section className="surface content-panel invite-panel" hidden={inlineChat || Boolean(playing && panel !== "invite")}>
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
        <section className="surface content-panel players-panel" hidden={inlineChat || Boolean(playing && panel !== "players")}>
          <div className="players-heading">
            <h2>Players</h2>{presence}
          </div>
          <ul className="players-list" tabIndex={0} aria-label="Seated players">
            {room.members.map((player) => <li key={player.id}>
              <Avatar player={player} online={player.id === playerId || online.includes(player.id)} />
              <span>{player.name}{player.id === playerId ? " (you)" : ""}</span>
              {player.id === room.hostId && <small>Host</small>}
            </li>)}
          </ul>
          <p className="muted seats-open">{room.capacity - room.members.length} open seats · {chips.format(room.startingChips)} starting chips</p>
        </section>
      </aside>
    </div>
  </main>
  return <Dialog.Root open={compact && chatOpen} onOpenChange={setChatOpen}>{content}</Dialog.Root>
}
