import { Clipboard } from "lucide-react"
import { useRef, useState } from "react"
import { Button, Input } from "../../components/ui"

export function PlayerId({ publicId, hint }: { publicId: string; hint?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState("")

  async function copyPlayerId() {
    try {
      await navigator.clipboard.writeText(publicId)
      setNotice("Player ID copied.")
    } catch {
      input.current?.focus()
      input.current?.select()
      setNotice("Player ID selected. Copy it from the field.")
    }
  }

  return <>
    <div className="form-grid player-id-row">
      <Input ref={input} aria-label="Player ID" readOnly value={publicId} onFocus={(event) => event.currentTarget.select()} />
      <Button variant="outline" aria-label="Copy player ID" onClick={copyPlayerId}><Clipboard size={17} /> Copy</Button>
    </div>
    <p className={notice ? "status-text player-id-status" : "muted player-id-status"} role="status">{notice || hint}</p>
  </>
}
