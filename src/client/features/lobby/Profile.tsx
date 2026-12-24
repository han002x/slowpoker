import { Mail, UserRound } from "lucide-react"
import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import type { Session } from "@supabase/supabase-js"
import type { PlayerStats, Profile as Player } from "../../../shared/contracts"
import { avatars } from "../../../shared/schemas"
import { Avatar, Button, ErrorText, Input } from "../../components/ui"
import { api, chips, formatError } from "../../lib/api"
import { requireSupabase } from "../../lib/supabase"

export default function Profile({ session, profile, onProfile, ensureSession }: {
  session: Session | null; profile: Player | null; onProfile: (profile: Player) => void; ensureSession: () => Promise<Session>
}) {
  const [avatar, setAvatar] = useState<Player["avatar"]>("jade")
  const [stats, setStats] = useState<PlayerStats | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const playerId = session?.user.id

  useEffect(() => { if (profile) setAvatar(profile.avatar) }, [profile])
  useEffect(() => {
    let active = true
    if (profile && profile.id === playerId) void api<PlayerStats>(`/players/${playerId}/stats`)
      .then((stats) => { if (active) setStats(stats) })
      .catch((error: unknown) => { if (active) setError(formatError(error)) })
    else setStats(null)
    return () => { active = false }
  }, [profile, playerId])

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

  function emailLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = String(new FormData(event.currentTarget).get("email"))
    void run(async () => {
      const auth = requireSupabase().auth
      const redirect = `${window.location.origin}/profile`
      const response = session
        ? await auth.updateUser({ email }, { emailRedirectTo: redirect })
        : await auth.signInWithOtp({ email, options: { emailRedirectTo: redirect, shouldCreateUser: false } })
      if (response.error) throw response.error
      setNotice("Check your email for a confirmation link.")
    })
  }

  return <main className="page inner-page">
    <div className="page-heading"><span className="eyebrow"><UserRound size={16} /> Player profile</span>
      <h1>{profile?.name ?? "Your profile"}</h1>
      <p className="muted">Manage your player identity and view your poker results.</p>
    </div>
    <ErrorText>{error}</ErrorText>
    {notice && <p className="status-text" role="status">{notice}</p>}
    <div className="profile-grid">
      {session && profile && <section className="surface content-panel"><h2>Table identity</h2>
        <form className="form-grid" onSubmit={save} key={`${profile.id}:${profile.name}`}>
          <label>Display name<Input name="name" defaultValue={profile.name} required maxLength={24} /></label>
          <fieldset><legend>Avatar color</legend><div className="avatar-options">
            {avatars.map((color) => <button type="button" key={color} className="avatar-option"
              aria-label={color} aria-pressed={avatar === color} onClick={() => setAvatar(color)}>
              <Avatar player={{ name: profile.name, avatar: color }} />
            </button>)}
          </div></fieldset>
          <Button type="submit" disabled={busy}>Save profile</Button>
        </form>
      </section>}
      <section className="surface content-panel"><h2>{session?.user.is_anonymous ? "Keep your progress" : "Sign in"}</h2>
        {session && !session.user.is_anonymous ? <>
          <p className="muted">{session.user.email}</p>
          <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
            const { error } = await requireSupabase().auth.signOut({ scope: "local" })
            if (error) throw error
          })}>Sign out</Button>
        </> : <>
          <p className="muted">{session ? "Link your guest identity to an email for access on other devices." : "Use the email linked to your player profile."}</p>
          <form className="form-grid" onSubmit={emailLink}>
            <label>Email address<Input type="email" name="email" placeholder="you@example.com" required /></label>
            <Button type="submit" disabled={busy}><Mail size={17} /> {session ? "Link email" : "Email me a sign-in link"}</Button>
          </form>
          {!session && <Button variant="ghost" disabled={busy} onClick={() => void run(async () => { await ensureSession() })}>Continue as guest</Button>}
        </>}
      </section>
    </div>
    {stats && <>
      <section className="surface content-panel results-panel"><h2>All-time results</h2>
        <div className="stat-grid">
          <div><strong>{chips.format(stats.totals.handsPlayed)}</strong><span>Hands played</span></div>
          <div><strong>{chips.format(stats.totals.handsWon)}</strong><span>Hands won</span></div>
          <div><strong>{Math.round(stats.totals.winRate * 100)}%</strong><span>Win rate</span></div>
          <div><strong>{chips.format(stats.totals.netChips)}</strong><span>Net chips</span></div>
        </div>
      </section>
      <section className="surface content-panel results-panel"><h2>Session results</h2>
        {stats.sessions.length ? <div className="scroll-table"><table>
          <thead><tr><th>Room</th><th>Hands</th><th>Won</th><th>Stack</th><th>Net chips</th></tr></thead>
          <tbody>{stats.sessions.map((row) => <tr key={row.gameId}>
            <td><strong>{row.roomName}</strong><small>{row.status === "playing" ? "In progress" : "Completed"} · {new Date(row.startedAt).toLocaleDateString()}</small></td>
            <td>{row.handsPlayed}</td><td>{row.handsWon}</td><td>{chips.format(row.stack)}</td><td>{chips.format(row.netChips)}</td>
          </tr>)}</tbody>
        </table></div> : <p className="muted">Complete a hand to see your first session result.</p>}
      </section>
    </>}
  </main>
}
