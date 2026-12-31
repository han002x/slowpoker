import { History } from "lucide-react"
import { useState } from "react"
import type { GameEvent } from "../../../game/types"
import type { ActionHistory, GameView } from "../../../shared/contracts"
import { Button, ErrorText } from "../../components/ui"
import { api, formatError } from "../../lib/api"
import { formatChips } from "./useChipDisplay"

function actionLabel({ action, chips: paid }: GameEvent) {
  const amount = paid === null ? "" : ` ${formatChips(paid)}`
  switch (action.type) {
    case "fold": return "Folded"
    case "check": return "Checked"
    case "call": return `Called${amount}`
    case "all_in": return `All in${amount}`
    case "raise": return `Raised to ${formatChips(action.amount)}`
  }
}

function groupByHand(actions: ActionHistory["actions"]) {
  const groups: { hand: number; actions: ActionHistory["actions"] }[] = []
  for (const entry of actions) {
    const latest = groups.at(-1)
    if (latest?.hand === entry.hand) latest.actions.push(entry)
    else groups.push({ hand: entry.hand, actions: [entry] })
  }
  return groups
}

export function ActionHistoryPanel({ game }: { game: GameView }) {
  const [pages, setPages] = useState<ActionHistory[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const page = pages.at(-1) ?? game

  async function older() {
    const before = page.actions.at(-1)?.version
    if (!before) return
    setPending(true)
    setError("")
    try {
      const history = await api<ActionHistory>(`/games/${game.id}/actions?before=${before}`)
      // Keep the first page stable while new actions arrive.
      const recent = { actions: game.actions, hasOlder: game.hasOlder }
      setPages(pages.length ? [...pages, history] : [recent, history])
    } catch (error) {
      setError(formatError(error))
    } finally {
      setPending(false)
    }
  }

  function navigate(remaining: ActionHistory[]) {
    setError("")
    setPages(remaining)
  }

  return <section className="surface content-panel history-panel" aria-label="Action history">
    <h2><History size={17} /> Action history</h2>
    {page.actions.length ? <div className="history-actions" key={pages.length} tabIndex={0} role="group" aria-label="Recorded actions">
      {groupByHand(page.actions).map(({ hand, actions }) => <div key={hand}>
        <h3 id={`history-hand-${hand}`}>Hand {hand}</h3>
        <ol aria-labelledby={`history-hand-${hand}`}>
          {actions.map((entry) => <li key={entry.version}>
            <span><strong>{game.players.find((player) => player.id === entry.playerId)?.name}</strong>
              <small>{entry.phase}</small></span>
            <span>{actionLabel(entry)}{entry.automatic && <small>Timed out</small>}</span>
          </li>)}
        </ol>
      </div>)}
    </div> : <p className="muted">Actions will appear as players take their turns.</p>}
    <ErrorText>{error}</ErrorText>
    {(pages.length > 0 || page.hasOlder) && <div className="history-nav">
      {pages.length > 0 && <Button variant="ghost" disabled={pending} onClick={() => navigate([])}>Latest</Button>}
      {pages.length > 1 && <Button variant="ghost" disabled={pending} onClick={() => navigate(pages.slice(0, -1))}>Newer</Button>}
      {page.hasOlder && <Button variant="outline" disabled={pending} onClick={() => void older()}>Older</Button>}
    </div>}
  </section>
}
