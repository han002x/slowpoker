import { Suspense, lazy, useEffect, useState } from "react"
import type { MouseEvent, PropsWithChildren } from "react"
import { CircleUserRound, LayoutGrid, Trophy } from "lucide-react"
import type { Profile } from "../shared/contracts"
import { Avatar, Button, ErrorText } from "./components/ui"
import { ThemePicker } from "./components/ThemePicker"
import Lobby from "./features/lobby/Lobby"
import { api, formatError } from "./lib/api"
import { navigate, useLocation } from "./lib/navigation"
import { ensurePlayerSession } from "./lib/session"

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
  const params = new URLSearchParams(query)
  const rankingsRoom = rankings ? params.get("room") : roomId
  const rankingsMode = params.get("mode") === "tournament" ? "tournament" : params.get("mode") === "chips" ? "chips" : null
  const allTime = rankingsRoom ? `/rankings?room=${encodeURIComponent(rankingsRoom)}&scope=all` : "/rankings"
  const profilePage = pathname === "/profile"
  const [player, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void ensurePlayerSession().then(() => api<Profile>("/profile")).then((current) => {
      if (active) setProfile(current)
    }).catch((error: unknown) => { if (active) setError(formatError(error)) })
    return () => { active = false }
  }, [attempt])

  function retry() {
    setError("")
    setAttempt((current) => current + 1)
  }

  return <>
    <header className="site-header"><div className="header-inner">
      <Link href="/" label="Slowpoker" className="brand"><span className="brand-mark" aria-hidden="true" /><span>slow<span>poker</span></span></Link>
      <nav className="main-nav" aria-label="Main navigation">
        <Link href="/" current={pathname === "/"}><LayoutGrid size={16} /> Lobby</Link>
        <Link href={allTime} current={rankings}><Trophy size={16} /> <span>Leaderboard</span></Link>
      </nav>
      <div className="header-actions">
        <ThemePicker />
        <Link href="/profile" className="profile-link" label="Profile" current={profilePage}>
          {player ? <Avatar player={player} /> : <CircleUserRound size={22} />}
          <span>{player?.name ?? "Profile"}</span>
        </Link>
      </div>
    </div></header>
    <Suspense fallback={<main className="page loading" role="status">Loading…</main>}>
      {error ? <main className="page inner-page"><section className="surface content-panel">
          <ErrorText>{error}</ErrorText>
          <Button variant="outline" onClick={retry}>Try again</Button>
        </section></main>
        : !player ? <main className="page loading" role="status">Loading your player profile…</main>
        : roomId ? <Room key={`${roomId}:${player.id}`} roomId={roomId} playerId={player.id} />
        : rankings ? <Leaderboards key={location} playerId={player.id} roomId={rankingsRoom} allTime={params.get("scope") === "all"} mode={rankingsMode} />
        : profilePage ? <ProfilePage key={player.id} profile={player} onProfile={setProfile} />
        : <Lobby key={`${player.id}:${query ?? ""}`} publicId={player.publicId} invite={params.get("join") ?? undefined} />}
    </Suspense>
    {!roomId && <footer className="site-footer page"><span><span className="brand-mark" aria-hidden="true" /> Slowpoker</span><span>Private tables · Virtual chips</span></footer>}
  </>
}
