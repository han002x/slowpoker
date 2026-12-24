import { Suspense, lazy, useCallback, useEffect, useState } from "react"
import type { MouseEvent, PropsWithChildren } from "react"
import type { Session } from "@supabase/supabase-js"
import { CircleUserRound, LayoutGrid, Trophy } from "lucide-react"
import type { Profile } from "../shared/contracts"
import { Avatar, Button, ErrorText } from "./components/ui"
import Lobby from "./features/lobby/Lobby"
import { api, formatError } from "./lib/api"
import { navigate, useLocation } from "./lib/navigation"
import { requireSupabase, supabase } from "./lib/supabase"

const Room = lazy(() => import("./features/poker/Room"))
const Leaderboards = lazy(() => import("./features/leaderboard/Leaderboards"))
const ProfilePage = lazy(() => import("./features/lobby/Profile"))

function Link({ href, children, className, current, label }: PropsWithChildren<{ href: string; className?: string; current?: boolean; label?: string }>) {
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(href)
  }
  return <a href={href} onClick={follow} className={className} aria-label={label} aria-current={current ? "page" : undefined}>{children}</a>
}

export function App() {
  const location = useLocation()
  const [pathname, query] = location.split("?")
  const roomId = pathname.match(/^\/room\/([^/]+)\/?$/)?.[1]
  const rankings = pathname === "/rankings"
  const profilePage = pathname === "/profile"
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!supabase)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState("")
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setReady(true)
    })
    return () => subscription.unsubscribe()
  }, [])

  const playerId = session?.user.id
  useEffect(() => {
    let active = true
    setProfile(null)
    if (playerId) {
      void api<Profile>("/profile").then((current) => {
        if (active) setProfile(current)
      }).catch((error: unknown) => { if (active) setError(formatError(error)) })
    }
    return () => { active = false }
  }, [playerId])

  const ensureSession = useCallback(async () => {
    const auth = requireSupabase().auth
    const current = await auth.getSession()
    if (current.data.session) return current.data.session
    const { data, error } = await auth.signInAnonymously()
    if (error || !data.session) throw error ?? new Error("Unable to start a guest session.")
    setSession(data.session)
    return data.session
  }, [])

  async function startGuest() {
    setStarting(true)
    setError("")
    try { await ensureSession() } catch (error) { setError(formatError(error)) } finally { setStarting(false) }
  }

  const requiresPlayer = Boolean(roomId || rankings)
  return <>
    <header className="site-header"><div className="header-inner">
      <Link href="/" className="brand"><span className="brand-mark">♠</span><span>slow<span>poker</span></span></Link>
      <nav className="main-nav" aria-label="Main navigation">
        <Link href="/" current={!rankings && !profilePage}><LayoutGrid size={16} /> Lobby</Link>
        <Link href="/rankings" current={rankings}><Trophy size={16} /> <span>Leaderboard</span></Link>
      </nav>
      <Link href="/profile" className="profile-link" label="Profile" current={profilePage}>
        {profile ? <Avatar player={profile} /> : <CircleUserRound size={22} />}
        <span>{profile?.name ?? "Profile"}</span>
      </Link>
    </div></header>
    {error && <div className="page app-error"><ErrorText>{error}</ErrorText></div>}
    <Suspense fallback={<main className="page loading" role="status">Loading…</main>}>
      {!ready && requiresPlayer ? <main className="page loading" role="status">Restoring session…</main>
        : requiresPlayer && !session ? <main className="page"><section className="surface sign-in-gate">
          <h1>{rankings ? "Poker leaderboard" : "Join the table"}</h1>
          <p className="muted">{rankings ? "Enter as a guest or sign in to view the rankings." : "Sign in to the account that joined this private room, or use its invitation code from the lobby."}</p>
          {rankings ? <Button onClick={startGuest} disabled={starting}>{starting ? "Connecting…" : "Continue as guest"}</Button>
            : <Button onClick={() => navigate("/")}>Go to lobby</Button>}
          <Button variant="ghost" onClick={() => navigate("/profile")}>Sign in</Button>
        </section></main>
        : roomId && session ? <Room key={`${roomId}:${session.user.id}`} roomId={roomId} playerId={session.user.id} />
        : rankings ? <Leaderboards />
        : profilePage ? <ProfilePage session={session} profile={profile} onProfile={setProfile} ensureSession={ensureSession} />
        : <Lobby key={query ?? ""} ensureSession={ensureSession} playerId={playerId} invite={new URLSearchParams(query).get("join") ?? undefined} />}
    </Suspense>
    <footer className="site-footer page"><span><span className="footer-spade">♠</span> Slowpoker</span><span>Private tables · Virtual chips</span></footer>
  </>
}
