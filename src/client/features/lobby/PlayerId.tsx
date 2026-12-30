import { Clipboard } from "lucide-react"
import { useRef, useState } from "react"
import type { FormEvent } from "react"
import { Button, Dialog, ErrorText, Input } from "../../components/ui"
import { api, formatError } from "../../lib/api"
import { restoreSession } from "../../lib/session"

function CopyField({ label, value, onNotice }: { label: string; value: string; onNotice: (message: string) => void }) {
  const input = useRef<HTMLInputElement>(null)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      onNotice(`${label} copied.`)
    } catch {
      input.current?.focus()
      input.current?.select()
      onNotice(`${label} selected. Copy it from the field.`)
    }
  }

  return <div className="form-grid player-id-row">
    <Input ref={input} aria-label={label} readOnly value={value} onFocus={(event) => event.currentTarget.select()} />
    <Button variant="outline" aria-label={`Copy ${label.toLowerCase()}`} onClick={copy}><Clipboard size={17} /> Copy</Button>
  </div>
}

export function PlayerId({ publicId, hint }: { publicId: string; hint?: string }) {
  const [notice, setNotice] = useState("")
  const [mode, setMode] = useState<"save" | "replace" | null>(null)
  return <>
    <CopyField label="Player ID" value={publicId} onNotice={setNotice} />
    <p className={notice ? "status-text player-id-status" : "muted player-id-status"} role="status">{notice || hint}</p>
    <div className="player-id-actions">
      <Button variant="outline" onClick={() => setMode("save")}>Save ID</Button>
      <Button variant="ghost" onClick={() => setMode("replace")}>Replace ID</Button>
    </div>
    {mode && <RecoveryDialog mode={mode} publicId={publicId} close={() => setMode(null)} />}
  </>
}

function RecoveryDialog({ mode, publicId, close }: { mode: "save" | "replace"; publicId: string; close: () => void }) {
  const [code, setCode] = useState("")
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  const saving = mode === "save"

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError("")
    try {
      if (saving) {
        const result = await api<{ code: string }>("/session/recovery-code", { method: "POST" })
        setCode(result.code)
        setPending(false)
      } else {
        await restoreSession(new FormData(event.currentTarget).get("code") as string)
      }
    } catch (error) {
      setError(formatError(error))
      setPending(false)
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !pending) close() }}
    title={saving ? "Save player ID" : "Replace player ID"}
    description={saving
      ? `Keep this code private. Anyone with it can play as ${publicId} and access your game history.`
      : `Switch from ${publicId} to your saved profile on all tabs in this browser. The two histories stay separate.`}>
    {code ? <>
      <CopyField label="Recovery code" value={code} onNotice={setNotice} />
      <p className="status-text" role="status">{notice || "Save the full code now. It’s shown only once."}</p>
      <Button onClick={close}>Done</Button>
    </> : <form className="form-grid recovery-form" onSubmit={submit}>
      {saving ? <p>Creating a code replaces any previous recovery code for this ID. Use it in Replace ID to restore your tables and scores.</p>
        : <>
          <label>Recovery code<Input name="code" type="password" autoComplete="off" placeholder="Paste the full code from Save ID" required /></label>
          <p>To return to your current profile later, save its recovery code before switching.</p>
        </>}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={pending}>{saving ? "Create recovery code" : "Replace ID"}</Button>
    </form>}
  </Dialog>
}
