import * as Dialog from "@radix-ui/react-dialog"
import { Check, ChevronLeft, Clipboard, Clock3, Coins, History, Link2, PanelRight, Trophy, UsersRound, X } from "lucide-react"
import { useEffect, useState, useSyncExternalStore } from "react"
import { ActionHistoryPanel } from "./ActionHistoryPanel"
import { ThemePicker } from "../../components/ThemePicker"
import { Avatar, Button, ErrorText } from "../../components/ui"
import { chips, formatError } from "../../lib/api"
import { navigate } from "../../lib/navigation"
import { Controls } from "./Controls"
import { Table } from "./Table"
import { formatBigBlinds, useChipDisplay } from "./useChipDisplay"
import { useRoom } from "./useRoom"
import { useRunout } from "./useRunout"

const mobileQuery = window.matchMedia("(max-width: 860px)")

function subscribeMobile(callback: () => void) {
  mobileQuery.addEventListener("change", callback)
  return () => mobileQuery.removeEventListener("change", callback)
}

export default function Room({ roomId, playerId }: { roomId: string; playerId: string }) {
  const { room, game, error, presence, connection, refresh, start, submit } = useRoom(roomId)
  const display = useChipDisplay(game?.bigBlind)
  const runout = useRunout(game, playerId)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState("")
  const [panel, setPanel] = useState<"players" | "invite" | null>(null)
  const [copied, setCopied] = useState(false)
  const isMobile = useSyncExternalStore(subscribeMobile, () => mobileQuery.matches)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    if (!isMobile) setDrawerOpen(false)
  }, [isMobile])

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
  const connected = Object.values(presence).filter((status) => status !== "Offline").length
  const interval = room.blindInterval === 1 ? room.blindMode.slice(0, -1) : `${room.blindInterval} ${room.blindMode}`
  const decisionTimeMs = room.handTimeSeconds == null ? null : room.handTimeSeconds * 1000
  const playing = Boolean(game && game.phase !== "completed")
  const showTabs = Boolean(playing || (isMobile && game))

  const stageDock = game ? (
    <Controls
      display={display}
      key={`${game.id}:${game.version}`}
      game={game}
      playerId={playerId}
      busy={busy}
      runout={runout}
      decisionTimeMs={decisionTimeMs}
      canStart={canStart}
      canStartDisabled={busy || room.members.length < 2}
      onStart={() => void perform(start)}
      onAction={(action) => void perform(() => submit(game, action))}
    />
  ) : room.game ? (
    <section className="stage-dock controls controls-3d controls-idle" aria-label="Turn controls">
      <div className="controls-body controls-body-center">
        <div className="waiting-turn-row">
          <span className="thinking-dots" aria-hidden="true"><i /><i /><i /></span>
          <p className="muted" role="status">Loading the current hand…</p>
        </div>
      </div>
    </section>
  ) : canStart ? (
    <section className="stage-dock controls controls-3d controls-start" aria-label="Turn controls">
      <div className="controls-start-row">
        <div className="controls-start-copy">
          <h2>Start when everyone is ready</h2>
          <p className="muted">{room.members.length < 2 ? "At least two players need a seat." : "Everyone starts with the room’s configured stack."}</p>
        </div>
        <Button disabled={busy || room.members.length < 2} onClick={() => void perform(start)}>
          Start game
        </Button>
      </div>
    </section>
  ) : (
    <section className="stage-dock controls controls-3d controls-idle" aria-label="Turn controls">
      <div className="controls-body controls-body-center">
        <div className="waiting-turn-row">
          <span className="thinking-dots" aria-hidden="true"><i /><i /><i /></span>
          <p className="muted">Waiting for the host to start the game.</p>
        </div>
      </div>
    </section>
  )

  const sidebarContent = (
    <>
      {showTabs && <div className="room-tabs" role="group" aria-label="Room panels">
        <Button variant="ghost" aria-pressed={!panel} onClick={() => setPanel(null)}><History size={16} /> History</Button>
        <Button variant="ghost" aria-pressed={panel === "players"} onClick={() => setPanel(panel === "players" ? null : "players")}>
          <UsersRound size={16} /> Players ({room.members.length})
        </Button>
        <Button variant="ghost" aria-pressed={panel === "invite"} onClick={() => setPanel(panel === "invite" ? null : "invite")}>
          <Link2 size={16} /> Invite
        </Button>
      </div>}
      {game && <div className="history-slot" hidden={Boolean(showTabs && panel)}><ActionHistoryPanel key={game.id} game={game} /></div>}
      <section className="surface content-panel invite-panel" hidden={Boolean(showTabs && panel !== "invite")}>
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
      <section className="surface content-panel players-panel" hidden={Boolean(showTabs && panel !== "players")}>
        <div className="players-heading">
          <h2>Players</h2><span className="presence"><span className={`live-dot ${connection}`} />
            {connection === "live" ? `${connected} online` : connection === "connecting" ? "Connecting…" : "Reconnecting…"}</span>
        </div>
        <ul className="players-list" tabIndex={0} aria-label="Seated players">
          {room.members.map((player) => <li key={player.id}>
            <Avatar player={player} status={presence[player.id]} />
            <span>{player.name}{player.id === playerId ? " (you)" : ""}</span>
            <small>
              {player.id === room.hostId && "Host"}
              {presence[player.id] && <span aria-hidden="true">{player.id === room.hostId && " · "}{presence[player.id]}</span>}
            </small>
          </li>)}
        </ul>
        <p className="muted seats-open">{room.capacity - room.members.length} open seats · {chips.format(room.startingChips)} starting chips ({formatBigBlinds(room.startingChips, room.bigBlind)})</p>
      </section>
    </>
  )
  return <main className={`page inner-page room-page${playing ? " room-playing" : ""}`}>
    <div className="room-heading">
      <div className="page-heading">
        {playing && <a className="back-to-lobby" href="/" aria-label="Back to lobby"><ChevronLeft size={22} /></a>}
        <h1 title={room.name}>{room.name}</h1>
        <p className="room-meta muted">
          <span><Coins size={15} /> Blinds {chips.format(game?.smallBlind ?? room.smallBlind)} / {chips.format(game?.bigBlind ?? room.bigBlind)}</span>
          {room.blindMode !== "fixed" && <span className="positive"><Trophy size={15} />
            Tournament{game?.blindLevel ? ` · Level ${game.blindLevel}` : ""} · Blinds double every {interval}
          </span>}
          {room.handTimeSeconds != null
            ? <span><Clock3 size={15} /> {room.handTimeSeconds}s per turn</span>
            : <span><Clock3 size={15} /> Unlimited time</span>}
          <span><UsersRound size={15} /> {room.members.length}/{room.capacity} seated</span>
          {playing && connection !== "live" && <span role="status">{connection === "connecting" ? "Connecting…" : "Reconnecting…"}</span>}
        </p>
      </div>
      <div className="room-heading-actions">
        {playing && <ThemePicker />}
        <Button variant="outline" className="room-rankings" aria-label="Room leaderboard" title="Room leaderboard"
          onClick={() => navigate(`/rankings?room=${room.id}${room.blindMode !== "fixed" ? "&mode=tournament" : ""}`)}><Trophy size={17} /> <span>Standings</span></Button>
        {isMobile && (
          <Button
            variant="outline"
            className="room-drawer-trigger"
            aria-label="Room details"
            aria-expanded={drawerOpen}
            title="Room details"
            onClick={() => setDrawerOpen(true)}
          >
            <PanelRight size={17} />
            <span>Details</span>
            <span className="drawer-count" aria-hidden="true">
              <span className={`live-dot ${connection}`} />
              {connected}
            </span>
          </Button>
        )}
      </div>
    </div>
    <ErrorText>{actionError || error}</ErrorText>
    <div className="room-grid">
      <div className="table-column">
        <Table
          display={display}
          game={game}
          members={room.members}
          playerId={playerId}
          presence={presence}
          runout={runout}
          decisionTimeMs={decisionTimeMs}
          footer={stageDock}
        />
      </div>
      {!isMobile && (
        <aside className="room-sidebar" aria-label="Room details">
          {sidebarContent}
        </aside>
      )}
    </div>
    {isMobile && (
      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay drawer-overlay" />
          <Dialog.Content className="room-drawer" aria-label="Room details">
            <div className="drawer-header">
              <Dialog.Title>Room details</Dialog.Title>
              <Dialog.Close className="icon-button drawer-close" aria-label="Close room details">
                <X size={18} />
              </Dialog.Close>
            </div>
            <Dialog.Description className="sr-only">
              Action history, seated players, and room invitation link.
            </Dialog.Description>
            <div className="drawer-body">
              {sidebarContent}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    )}
  </main>
}
