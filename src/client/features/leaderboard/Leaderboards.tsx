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

  return <main className="page inner-page rankings-page">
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
      {data?.length ? <div className="scroll-table" role="region" aria-label="Rankings table" tabIndex={0}><table className="data-table standings-table" role="table">
        <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Rank</th><th scope="col" role="columnheader">Player</th><th scope="col" role="columnheader">Hands</th>
          <th scope="col" role="columnheader">Won</th><th scope="col" role="columnheader">Win rate</th><th scope="col" role="columnheader">Net chips</th></tr></thead>
        <tbody role="rowgroup">{data.map((player, index) => <tr role="row" key={player.id}>
          <td role="cell">{index + 1}</td><td role="cell"><span className="player-label"><Avatar player={player} /><span>{player.name}</span></span></td>
          <td role="cell" data-label="Hands">{player.handsPlayed}</td><td role="cell" data-label="Won">{player.handsWon}</td>
          <td role="cell" data-label="Win rate">{Math.round(player.winRate * 100)}%</td>
          <td role="cell" data-label="Net chips" className={player.netChips > 0 ? "positive" : ""}>{player.netChips > 0 ? "+" : ""}{chips.format(player.netChips)}</td>
        </tr>)}</tbody>
      </table></div> : !error && <p className="empty-state muted">{data ? "Rankings appear after the first completed hand." : "Loading rankings…"}</p>}
    </section>
  </main>
}
