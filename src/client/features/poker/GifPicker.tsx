import { useEffect, useState } from "react"
import { z } from "zod"
import { giphyIdSchema } from "../../../shared/schemas"
import { Button, ErrorText, Input } from "../../components/ui"

const apiKey = import.meta.env.VITE_GIPHY_API_KEY?.trim() ?? ""
const resultsSchema = z.object({
  data: z.array(z.object({
    id: giphyIdSchema,
    title: z.string(),
    images: z.object({ fixed_width: z.object({ url: z.url({ protocol: /^https$/, hostname: /^media\d*\.giphy\.com$/ }) }) }),
  })),
})

function gifFromLink(value: string) {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== "https:") return
    const parts = url.pathname.split("/").filter(Boolean)
    if (/^(www\.)?giphy\.com$/.test(url.hostname) && ["gifs", "embed"].includes(parts[0])) {
      return giphyIdSchema.safeParse(parts[1]?.split("-").at(-1)).data
    }
    if (/^media\d*\.giphy\.com$/.test(url.hostname) && ["media", "v1"].includes(parts[0]) && parts.length >= 3) {
      return giphyIdSchema.safeParse(parts.at(-2)).data
    }
  } catch {
    return
  }
}

function Attribution() {
  return <a className="giphy-brand" href="https://giphy.com/" target="_blank" rel="noreferrer">
    <img src="/powered-by-giphy.png" alt="Powered by GIPHY" />
  </a>
}

export function SharedGif({ id }: { id: string }) {
  const [failed, setFailed] = useState(false)
  return <div className="chat-gif">
    <a href={`https://giphy.com/gifs/${id}`} target="_blank" rel="noreferrer">
      {failed ? "View GIF on GIPHY" : <img loading="lazy" referrerPolicy="no-referrer"
        src={`https://media.giphy.com/media/${id}/giphy.gif`} alt="GIPHY GIF" onError={() => setFailed(true)} />}
    </a>
    <Attribution />
  </div>
}

interface GifProps {
  busy: boolean
  send: (content: { type: "gif"; id: string }) => void
}

function GifResults({ query, busy, send }: GifProps & { query: string }) {
  const [results, setResults] = useState<z.infer<typeof resultsSchema>["data"]>([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setLoading(true)
    setError("")
    const timer = setTimeout(async () => {
      const params = new URLSearchParams({ api_key: apiKey, limit: "12", rating: "pg" })
      const searching = Boolean(query.trim())
      if (searching) params.set("q", query)
      try {
        const url = `https://api.giphy.com/v1/gifs/${searching ? "search" : "trending"}?${params}`
        const response = await fetch(url, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]), referrerPolicy: "no-referrer",
        })
        if (!response.ok) throw new Error()
        const { data } = resultsSchema.parse(await response.json())
        if (!signal.aborted) setResults(data)
      } catch {
        if (!signal.aborted) setError("GIPHY is unavailable. Paste a GIPHY link instead.")
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }, query ? 400 : 0)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query])

  if (loading) return <p role="status">Loading GIFs…</p>
  if (error) return <ErrorText>{error}</ErrorText>
  if (!results.length) return <p role="status">No GIFs found.</p>
  return <div className="gif-grid">
    {results.map(({ id, title, images }) => <button key={id} disabled={busy} onClick={() => send({ type: "gif", id })}>
      <img referrerPolicy="no-referrer" src={images.fixed_width.url} alt={title || "Send GIF"} />
    </button>)}
  </div>
}

export function GifPicker({ busy, send }: GifProps) {
  const [query, setQuery] = useState("")
  const link = !apiKey || /^https?:/i.test(query.trim())
  const linkedId = link && gifFromLink(query)

  return <div className="form-grid">
    <label>{apiKey ? "Search or paste a GIPHY link" : "Paste a GIPHY link"}
      <Input value={query} maxLength={512} autoComplete="off" placeholder={apiKey ? "Search GIFs…" : "https://giphy.com/gifs/…"}
        onChange={(event) => setQuery(event.target.value)} />
    </label>
    {linkedId && <>
      <SharedGif key={linkedId} id={linkedId} />
      <Button disabled={busy} onClick={() => send({ type: "gif", id: linkedId })}>Send GIF</Button>
    </>}
    {link && !linkedId && <>
      {query && <ErrorText>Use a GIF page or media link from GIPHY.</ErrorText>}
      <a className="button button-outline" href="https://giphy.com/" target="_blank" rel="noreferrer">Browse GIPHY ↗</a>
    </>}
    {!link && <GifResults query={query} busy={busy} send={send} />}
    {!linkedId && <Attribution />}
  </div>
}
