import { ArrowLeft, Trophy } from "lucide-react"
import { useEffect, useState } from "react"
import type { Standing } from "../../../shared/contracts"
import { Avatar, Button, ErrorText } from "../../components/ui"
import { api, chips, formatError } from "../../lib/api"
import { navigate, useLocation } from "../../lib/navigation"

export default function Leaderboards() {
  const room = new URLSearchParams(useLocation().split("?")[1]).get("room")
  const [data, setData] = useState<Standing[] | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    setData(null)
    setError("")
    void api<{ standings: Standing[] }>(`/leaderboards${room ? `?room=${encodeURIComponent(room)}` : ""}`)
      .then(({ standings }) => { if (active) setData(standings) })
      .catch((error: unknown) => { if (active) setError(formatError(error)) })
    return () => { active = false }
  }, [room])

  return <main className="page inner-page">
    <div className="page-heading"><span className="eyebrow"><Trophy size={16} /> Standings</span>
      <h1>{room ? "Room leaderboard" : "Leaderboard"}</h1>
      <p className="muted">{room ? "Rankings from completed hands at this table." : "All-time rankings by net virtual chips won."}</p>
    </div>
    {room && <div className="heading-actions">
      <Button variant="ghost" onClick={() => navigate(`/room/${room}`)}><ArrowLeft size={16} /> Back to room</Button>
      <Button variant="outline" onClick={() => navigate("/rankings")}>All-time rankings</Button>
    </div>}
    <ErrorText>{error}</ErrorText>
    <section className="surface rankings-panel" aria-label="Rankings">
      {data?.length ? <div className="scroll-table"><table>
        <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Hands</th>
          <th scope="col">Won</th><th scope="col">Win rate</th><th scope="col">Net chips</th></tr></thead>
        <tbody>{data.map((player, index) => <tr key={player.id}>
          <td>{index + 1}</td><td><span className="player-label"><Avatar player={player} />{player.name}</span></td>
          <td>{player.handsPlayed}</td><td>{player.handsWon}</td><td>{Math.round(player.winRate * 100)}%</td>
          <td className={player.netChips > 0 ? "positive" : ""}>{player.netChips > 0 ? "+" : ""}{chips.format(player.netChips)}</td>
        </tr>)}</tbody>
      </table></div> : !error && <p className="empty-state muted">{data ? "Rankings appear after the first completed hand." : "Loading rankings…"}</p>}
    </section>
  </main>
}
