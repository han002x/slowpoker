import { Clipboard, UserRound } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import type { FormEvent } from "react"
import type { PlayerStats, Profile as Player } from "../../../shared/contracts"
import { avatars } from "../../../shared/schemas"
import { Avatar, Button, ErrorText, Input } from "../../components/ui"
import { api, chips, formatError } from "../../lib/api"

export default function Profile({ profile, onProfile }: {
  profile: Player; onProfile: (profile: Player) => void
}) {
  const [avatar, setAvatar] = useState(profile.avatar)
  const [stats, setStats] = useState<PlayerStats | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [copyNotice, setCopyNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const idInput = useRef<HTMLInputElement>(null)
  const playerId = profile.publicId

  useEffect(() => {
    let active = true
    void api<PlayerStats>(`/players/${playerId}/stats`)
      .then((stats) => { if (active) setStats(stats) })
      .catch((error: unknown) => { if (active) setError(formatError(error)) })
    return () => { active = false }
  }, [playerId])

  async function run(operation: () => Promise<void>) {
    setBusy(true)
    setError("")
    setNotice("")
    try { await operation() } catch (error) { setError(formatError(error)) } finally { setBusy(false) }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = new FormData(event.currentTarget).get("name")
    void run(async () => {
      const updated = await api<Player>("/profile", { method: "PATCH", body: { name, avatar } })
      onProfile(updated)
      setNotice("Profile saved.")
    })
  }

  async function copyPlayerId() {
    try {
      await navigator.clipboard.writeText(playerId)
      setCopyNotice("Player ID copied.")
    } catch {
      idInput.current?.focus()
      idInput.current?.select()
      setCopyNotice("Player ID selected. Copy it from the field.")
    }
  }

  return <main className="page inner-page profile-page">
    <div className="page-heading"><span className="eyebrow"><UserRound size={16} /> Player profile</span>
      <h1>{profile.name}</h1>
    </div>
    <ErrorText>{error}</ErrorText>
    {notice && <p className="status-text" role="status">{notice}</p>}
    <div className="profile-dashboard">
      <div className="profile-grid">
        <section className="surface content-panel"><h2>Table identity</h2>
          <form className="form-grid profile-identity" onSubmit={save} key={`${profile.id}:${profile.name}`}>
            <label>Display name<Input name="name" defaultValue={profile.name} required maxLength={24} /></label>
            <fieldset><legend>Avatar color</legend><div className="avatar-options">
              {avatars.map((color) => <button type="button" key={color} className="avatar-option"
                aria-label={color} aria-pressed={avatar === color} onClick={() => setAvatar(color)}>
                <Avatar player={{ name: profile.name, avatar: color }} />
              </button>)}
            </div></fieldset>
            <Button type="submit" disabled={busy}>Save profile</Button>
          </form>
        </section>
        <section className="surface content-panel"><h2>Your player ID</h2>
          <p className="muted">This browser remembers the player ID that tracks your tables and scores. Clearing site data or using a different browser starts a new player.</p>
          <div className="form-grid player-id-row">
            <Input ref={idInput} aria-label="Player ID" readOnly value={playerId} onFocus={(event) => event.currentTarget.select()} />
            <Button variant="outline" aria-label="Copy player ID" onClick={copyPlayerId}><Clipboard size={17} /> Copy</Button>
          </div>
          <p className="status-text player-id-status" role="status">{copyNotice}</p>
        </section>
      </div>
      {stats && <div className="profile-results">
        <section className="surface content-panel results-panel"><h2>All-time results</h2>
          <div className="stat-grid">
            <div><strong>{chips.format(stats.totals.handsPlayed)}</strong><span>Hands played</span></div>
            <div><strong>{chips.format(stats.totals.handsWon)}</strong><span>Hands won</span></div>
            <div><strong>{Math.round(stats.totals.winRate * 100)}%</strong><span>Win rate</span></div>
            <div><strong>{chips.format(stats.totals.netChips)}</strong><span>Net chips</span></div>
          </div>
        </section>
        <section className="surface content-panel results-panel"><h2>Session results</h2>
          {stats.sessions.length ? <div className="scroll-table" role="region" aria-label="Session results table" tabIndex={0}><table className="data-table session-table" role="table">
            <thead role="rowgroup"><tr role="row">
              <th scope="col" role="columnheader">Room</th><th scope="col" role="columnheader">Hands</th><th scope="col" role="columnheader">Won</th>
              <th scope="col" role="columnheader">Stack</th><th scope="col" role="columnheader">Net chips</th>
            </tr></thead>
            <tbody role="rowgroup">{stats.sessions.map((row) => <tr role="row" key={row.gameId}>
              <td role="cell"><strong>{row.roomName}</strong><small>{row.status === "playing" ? "In progress" : "Completed"} · {new Date(row.startedAt).toLocaleDateString()}</small></td>
              <td role="cell" data-label="Hands">{row.handsPlayed}</td><td role="cell" data-label="Won">{row.handsWon}</td>
              <td role="cell" data-label="Stack">{chips.format(row.stack)}</td><td role="cell" data-label="Net chips">{chips.format(row.netChips)}</td>
            </tr>)}</tbody>
          </table></div> : <p className="muted">Complete a hand to see your first session result.</p>}
        </section>
      </div>}
    </div>
  </main>
}
