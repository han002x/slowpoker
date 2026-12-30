import { UserRound } from "lucide-react"
import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import {
  avatarCategoryTabs,
  getAvatarLabel,
  monogramAvatars,
  monogramLabels,
  presetAvatars,
} from "../../../shared/avatars"
import type { AvatarCategory, AvatarId } from "../../../shared/avatars"
import type { PlayerStats, Profile as Player } from "../../../shared/contracts"
import { Avatar, Button, ErrorText, Input } from "../../components/ui"
import { api, chips, formatError } from "../../lib/api"
import { PlayerId } from "./PlayerId"

interface AvatarOptionItem {
  id: AvatarId
  label: string
  shortLabel: string
}

function optionsForCategory(category: AvatarCategory): AvatarOptionItem[] {
  const presets: AvatarOptionItem[] = presetAvatars
    .filter((item) => category === "all" || item.category === category)
    .map((item) => ({ id: item.id, label: item.name, shortLabel: item.shortName }))
  if (category === "monograms") {
    return monogramAvatars.map((id) => ({ id, label: monogramLabels[id], shortLabel: monogramLabels[id] }))
  }
  if (category === "all") {
    return [
      ...presets,
      ...monogramAvatars.map((id) => ({ id, label: monogramLabels[id], shortLabel: monogramLabels[id] })),
    ]
  }
  return presets
}

export default function Profile({ profile, onProfile }: {
  profile: Player; onProfile: (profile: Player) => void
}) {
  const [avatar, setAvatar] = useState<AvatarId>(profile.avatar)
  const [category, setCategory] = useState<AvatarCategory>("all")
  const [stats, setStats] = useState<PlayerStats | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const playerId = profile.publicId
  const visibleOptions = optionsForCategory(category)

  useEffect(() => {
    setAvatar(profile.avatar)
  }, [profile.avatar])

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

  return <main className="page inner-page profile-page">
    <div className="page-heading profile-heading">
      <span className="eyebrow"><UserRound size={16} /> Player profile</span>
      <div className="profile-title-row">
        <Avatar player={{ name: profile.name, avatar }} className="profile-hero-avatar" />
        <h1>{profile.name}</h1>
      </div>
    </div>
    <ErrorText>{error}</ErrorText>
    {notice && <p className="status-text" role="status">{notice}</p>}
    <div className="profile-layout">
      <section className="surface content-panel profile-identity-panel">
        <h2>Table identity</h2>
        <form className="form-grid profile-identity" onSubmit={save} key={`${profile.id}:${profile.name}`}>
          <div className="profile-name-row">
            <label>Display name<Input name="name" defaultValue={profile.name} required maxLength={24} /></label>
            <Button type="submit" disabled={busy}>Save profile</Button>
          </div>
          <fieldset className="avatar-picker">
            <div className="avatar-picker-header">
              <legend>Avatar</legend>
              <span className="avatar-selection-badge" aria-live="polite">
                <Avatar player={{ name: profile.name, avatar }} />
                <span>{getAvatarLabel(avatar)}</span>
              </span>
            </div>
            <div className="avatar-tabs" role="tablist" aria-label="Avatar categories">
              {avatarCategoryTabs.map((tab) => (
                <button
                  type="button"
                  key={tab.id}
                  role="tab"
                  aria-selected={category === tab.id}
                  className="avatar-tab"
                  onClick={() => setCategory(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="avatar-options" role="tabpanel">
              {visibleOptions.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  className="avatar-option"
                  aria-label={option.label}
                  title={option.label}
                  aria-pressed={avatar === option.id}
                  onClick={() => setAvatar(option.id)}
                >
                  <Avatar player={{ name: profile.name, avatar: option.id }} />
                  <span className="avatar-option-label">{option.shortLabel}</span>
                </button>
              ))}
            </div>
          </fieldset>
        </form>
      </section>
      <div className="profile-rail">
        {stats && <section className="surface content-panel profile-stats-panel"><h2>All-time results</h2>
          <div className="stat-grid">
            <div><strong>{chips.format(stats.totals.handsPlayed)}</strong><span>Hands played</span></div>
            <div><strong>{chips.format(stats.totals.handsWon)}</strong><span>Hands won</span></div>
            <div><strong>{Math.round(stats.totals.winRate * 100)}%</strong><span>Win rate</span></div>
            <div><strong>{chips.format(stats.totals.netChips)}</strong><span>Net chips</span></div>
          </div>
        </section>}
        <section className="surface content-panel profile-id-panel"><h2>Your player ID</h2>
          <p className="muted">Use Save ID to get a private recovery code. The public ID alone can’t restore your profile.</p>
          <PlayerId publicId={playerId} />
        </section>
      </div>
      {stats && <section className="surface content-panel profile-sessions-panel"><h2>Session results</h2>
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
      </section>}
    </div>
  </main>
}
