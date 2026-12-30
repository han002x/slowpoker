import { ArrowLeft, Info } from "lucide-react"
import { useEffect, useState } from "react"
import type { RoomView, Standing, TournamentStanding } from "../../../shared/contracts"
import { Avatar, Button, Dialog, ErrorText } from "../../components/ui"
import { api, chips, formatError } from "../../lib/api"
import { navigate } from "../../lib/navigation"

type LeaderboardMode = "tournament" | "chips"

function rankingsUrl(roomId: string | null | undefined, scope: "room" | "all", mode?: LeaderboardMode) {
  const params = new URLSearchParams()
  if (roomId) params.set("room", roomId)
  if (scope === "all" && roomId) params.set("scope", "all")
  if (mode) params.set("mode", mode)
  const query = params.toString()
  return query ? `/rankings?${query}` : "/rankings"
}

export default function Leaderboards({ playerId, roomId, allTime, mode }: {
  playerId: string
  roomId?: string | null
  allTime: boolean
  mode?: LeaderboardMode | null
}) {
  const inRoom = Boolean(roomId && !allTime)
  const [room, setRoom] = useState<Pick<RoomView, "name" | "blindMode"> | null>(null)
  const [roomReady, setRoomReady] = useState(!roomId)
  const [chipsData, setChipsData] = useState<Standing[] | null>(null)
  const [tournamentData, setTournamentData] = useState<TournamentStanding[] | null>(null)
  const [error, setError] = useState("")
  const [help, setHelp] = useState(false)

  useEffect(() => {
    if (!roomId) {
      setRoom(null)
      setRoomReady(true)
      return
    }
    setRoomReady(false)
    const controller = new AbortController()
    void api<RoomView>(`/rooms/${encodeURIComponent(roomId)}`, { signal: controller.signal })
      .then(({ name, blindMode }) => {
        setRoom({ name, blindMode })
        setRoomReady(true)
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setRoom({ name: "Room", blindMode: "fixed" })
          setRoomReady(true)
        }
      })
    return () => controller.abort()
  }, [roomId])

  const roomIsTournament = room ? room.blindMode !== "fixed" : mode === "tournament"
  const activeMode: LeaderboardMode = inRoom
    ? (roomIsTournament ? "tournament" : "chips")
    : (mode ?? (roomId && room && !roomIsTournament ? "chips" : "tournament"))
  const readyToLoad = !inRoom || mode !== null || roomReady

  useEffect(() => {
    if (!readyToLoad) return
    const controller = new AbortController()
    const { signal } = controller
    const roomQuery = inRoom && roomId ? `?room=${encodeURIComponent(roomId)}` : ""
    setError("")
    if (activeMode === "tournament") {
      setTournamentData(null)
      void api<{ standings: TournamentStanding[] }>(`/leaderboards/tournaments${roomQuery}`, { signal })
        .then(({ standings }) => setTournamentData(standings))
        .catch((err: unknown) => { if (!signal.aborted) setError(formatError(err)) })
    } else {
      setChipsData(null)
      void api<{ standings: Standing[] }>(`/leaderboards${roomQuery}`, { signal })
        .then(({ standings }) => setChipsData(standings))
        .catch((err: unknown) => { if (!signal.aborted) setError(formatError(err)) })
    }
    return () => controller.abort()
  }, [activeMode, inRoom, roomId, readyToLoad])

  const roomName = room?.name ?? ""
  const activeList = activeMode === "tournament" ? tournamentData : chipsData
  const roomDefaultMode: LeaderboardMode = roomIsTournament ? "tournament" : "chips"

  return <main className="page inner-page rankings-page">
    {roomId && <Button variant="ghost" className="back-to-room" onClick={() => navigate(`/room/${encodeURIComponent(roomId)}`)}>
      <ArrowLeft size={16} /> Back to {roomName || "room"}
    </Button>}
    <div className="page-heading rankings-heading">
      <h1 aria-label={inRoom ? "Room leaderboard" : undefined}>Leaderboard</h1>
      <div className="rankings-controls">
        {roomId && <div className="rank-scope" role="group" aria-label="Leaderboard scope">
          <Button aria-pressed={inRoom} onClick={() => navigate(rankingsUrl(roomId, "room", roomDefaultMode))}>{roomName || "Room"}</Button>
          <Button aria-pressed={!inRoom} onClick={() => navigate(rankingsUrl(roomId, "all", activeMode))}>All-time</Button>
        </div>}
        {!inRoom && <div className="rank-scope" role="group" aria-label="Leaderboard mode">
          <Button aria-pressed={activeMode === "tournament"} onClick={() => navigate(rankingsUrl(roomId, "all", "tournament"))}>Tournament</Button>
          <Button aria-pressed={activeMode === "chips"} onClick={() => navigate(rankingsUrl(roomId, "all", "chips"))}>Net chips</Button>
        </div>}
      </div>
    </div>
    <p className="muted rankings-note">
      {!inRoom && "All-time top 100 · "}
      {activeMode === "tournament"
        ? "Weighted rating from completed tournament games (2–9 players)."
        : "Ranked by net chips from completed hands."}
    </p>
    <ErrorText>{error}</ErrorText>
    <section className="surface rankings-panel" aria-label="Rankings">
      {activeMode === "tournament" ? (
        tournamentData?.length ? <div className="scroll-table" role="region" aria-label="Rankings table" tabIndex={0}><table className="data-table standings-table" role="table">
          <thead role="rowgroup"><tr role="row"><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Games</th>
            <th scope="col">Wins</th><th scope="col">ITM</th><th scope="col" aria-sort="descending">Rating ↓</th></tr></thead>
          <tbody role="rowgroup">{tournamentData.map((player, index) => {
            const mine = player.id === playerId
            const itmPct = Math.round(player.itmRate * 100)
            const roundedRating = Math.round(player.rating)
            return <tr role="row" key={player.id} className={mine ? "viewer-row" : undefined}>
              <td role="cell">{index + 1}</td>
              <td role="cell"><div className="player-label"><Avatar player={player} /><div>
                {player.name}{mine && <strong> · You</strong>}
                <small>{player.wins}W · {itmPct}% ITM · Avg #{player.avgRank.toFixed(1)}</small>
              </div></div></td>
              <td role="cell">{player.gamesPlayed}</td>
              <td role="cell">{player.wins}</td>
              <td role="cell">{itmPct}%</td>
              <td role="cell" className={player.rating > 1000 ? "positive" : ""}>{roundedRating}</td>
            </tr>
          })}</tbody>
        </table></div> : !error && <p className="empty-state muted">{tournamentData ? "Tournament ratings appear after the first completed tournament game." : "Loading rankings…"}</p>
      ) : (
        chipsData?.length ? <div className="scroll-table" role="region" aria-label="Rankings table" tabIndex={0}><table className="data-table standings-table" role="table">
          <thead role="rowgroup"><tr role="row"><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Hands</th>
            <th scope="col">Won</th><th scope="col">Win rate</th><th scope="col" aria-sort="descending">Net chips ↓</th></tr></thead>
          <tbody role="rowgroup">{chipsData.map((player, index) => {
            const mine = player.id === playerId
            const rate = Math.round(player.winRate * 100)
            return <tr role="row" key={player.id} className={mine ? "viewer-row" : undefined}>
              <td role="cell">{index + 1}</td>
              <td role="cell"><div className="player-label"><Avatar player={player} /><div>
                {player.name}{mine && <strong> · You</strong>}
                <small>{player.handsWon} of {player.handsPlayed} won · {rate}%</small>
              </div></div></td>
              <td role="cell">{player.handsPlayed}</td><td role="cell">{player.handsWon}</td>
              <td role="cell">{rate}%</td>
              <td role="cell" className={player.netChips > 0 ? "positive" : ""}>{player.netChips > 0 ? "+" : ""}{chips.format(player.netChips)}</td>
            </tr>
          })}</tbody>
        </table></div> : !error && <p className="empty-state muted">{chipsData ? "Rankings appear after the first completed hand." : "Loading rankings…"}</p>
      )}
    </section>
    <div className="rankings-footer">
      {!inRoom && activeList && !activeList.some((player) => player.id === playerId)
        ? <a href="/profile">View your totals in Profile</a>
        : activeList && <span>{activeList.length} {activeList.length === 1 ? "player" : "players"}</span>}
      <Button variant="ghost" onClick={() => setHelp(true)}>
        <Info size={15} /> {activeMode === "tournament" ? "How ratings work" : "How ties work"}
      </Button>
    </div>
    <Dialog open={help} onOpenChange={setHelp}
      title={activeMode === "tournament" ? "How tournament ratings work" : "How ties work"}
      description={activeMode === "tournament"
        ? "Completed tournament games award zero-sum placement and ITM points scaled by table size (√N), with Bayesian shrinkage toward 1000."
        : "Players with equal net chips are ranked by hands won, then by internal player ID."}>
      {activeMode === "tournament" ? <>
        <p className="muted">ITM pays top 1 (2–3 players), top 2 (4–5 players, 65/35), and top 3 (6–9 players, 50/30/20). New players start at 1000 with a 5-game prior so small samples stay balanced.</p>
        <p className="muted">Simultaneous eliminations break ties by starting stack on the bust hand (equal stacks split averaged points). Equal ratings break by ITM rate, wins, games played, then player ID.</p>
      </> : <p className="muted">Only completed hands count. The all-time leaderboard shows up to 100 players.</p>}
    </Dialog>
  </main>
}
