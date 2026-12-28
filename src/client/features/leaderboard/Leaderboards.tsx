import { ArrowLeft, Info } from "lucide-react"
import { useEffect, useState } from "react"
import type { RoomView, Standing } from "../../../shared/contracts"
import { Avatar, Button, Dialog, ErrorText } from "../../components/ui"
import { api, chips, formatError } from "../../lib/api"
import { navigate } from "../../lib/navigation"

export default function Leaderboards({ playerId, roomId, allTime }: {
  playerId: string
  roomId?: string | null
  allTime: boolean
}) {
  const inRoom = Boolean(roomId && !allTime)
  const roomQuery = roomId ? `?room=${encodeURIComponent(roomId)}` : ""
  const [roomName, setRoomName] = useState("")
  const [data, setData] = useState<Standing[] | null>(null)
  const [error, setError] = useState("")
  const [help, setHelp] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    if (roomId) {
      void api<RoomView>(`/rooms/${encodeURIComponent(roomId)}`, { signal })
        .then(({ name }) => setRoomName(name))
        .catch(() => setRoomName("Room"))
    }
    void api<{ standings: Standing[] }>(`/leaderboards${inRoom ? roomQuery : ""}`, { signal })
      .then(({ standings }) => setData(standings))
      .catch((error: unknown) => { if (!signal.aborted) setError(formatError(error)) })
    return () => controller.abort()
  }, [roomId, inRoom, roomQuery])

  return <main className="page inner-page rankings-page">
    {roomId && <Button variant="ghost" className="back-to-room" onClick={() => navigate(`/room/${encodeURIComponent(roomId)}`)}>
      <ArrowLeft size={16} /> Back to {roomName || "room"}
    </Button>}
    <div className="page-heading rankings-heading">
      <h1 aria-label={inRoom ? "Room leaderboard" : undefined}>Leaderboard</h1>
      {roomId && <div className="rank-scope" role="group" aria-label="Leaderboard scope">
        <Button aria-pressed={inRoom} onClick={() => navigate(`/rankings${roomQuery}`)}>{roomName || "Room"}</Button>
        <Button aria-pressed={!inRoom} onClick={() => navigate(`/rankings${roomQuery}&scope=all`)}>All-time</Button>
      </div>}
    </div>
    <p className="muted rankings-note">{!inRoom && "All-time top 100 · "}Ranked by net chips from completed hands.</p>
    <ErrorText>{error}</ErrorText>
    <section className="surface rankings-panel" aria-label="Rankings">
      {data?.length ? <div className="scroll-table" role="region" aria-label="Rankings table" tabIndex={0}><table className="data-table standings-table" role="table">
        <thead role="rowgroup"><tr role="row"><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Hands</th>
          <th scope="col">Won</th><th scope="col">Win rate</th><th scope="col" aria-sort="descending">Net chips ↓</th></tr></thead>
        <tbody role="rowgroup">{data.map((player, index) => {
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
      </table></div> : !error && <p className="empty-state muted">{data ? "Rankings appear after the first completed hand." : "Loading rankings…"}</p>}
    </section>
    <div className="rankings-footer">
      {!inRoom && data && !data.some((player) => player.id === playerId)
        ? <a href="/profile">View your totals in Profile</a>
        : data && <span>{data.length} {data.length === 1 ? "player" : "players"}</span>}
      <Button variant="ghost" onClick={() => setHelp(true)}><Info size={15} /> How ties work</Button>
    </div>
    <Dialog open={help} onOpenChange={setHelp} title="How ties work"
      description="Players with equal net chips are ranked by hands won, then by internal player ID.">
      <p className="muted">Only completed hands count. The all-time leaderboard shows up to 100 players.</p>
    </Dialog>
  </main>
}
