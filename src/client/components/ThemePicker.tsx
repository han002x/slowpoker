import * as Dialog from "@radix-ui/react-dialog"
import { Check, Palette, X } from "lucide-react"
import { createContext, useContext, useEffect, useLayoutEffect, useState } from "react"
import type { ReactNode } from "react"

const themes = [
  { id: "clubhouse", name: "Clubhouse", palette: "Forest green & brass" },
  { id: "after-hours", name: "After Hours", palette: "Midnight blue & cyan" },
] as const

type Theme = typeof themes[number]["id"]
const storageKey = "slowpoker.theme"
const ThemeContext = createContext<{ theme: Theme; choose: (theme: Theme) => void } | null>(null)

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(storageKey)
    return themes.find(({ id }) => id === saved)?.id ?? "clubhouse"
  } catch {
    return "clubhouse"
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState(readTheme)

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    const color = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (color) color.content = getComputedStyle(root).getPropertyValue("--bg").trim()
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (icon) icon.href = `/spade.svg#${theme}`
  }, [theme])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setTheme(readTheme())
    }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [])

  function choose(next: Theme) {
    setTheme(next)
    try {
      localStorage.setItem(storageKey, next)
    } catch {
      // The current tab can still change themes when browser storage is blocked.
    }
  }

  return <ThemeContext.Provider value={{ theme, choose }}>{children}</ThemeContext.Provider>
}

export function ThemePicker() {
  const { theme, choose } = useContext(ThemeContext)!
  return <Dialog.Root>
    <Dialog.Trigger className="theme-trigger" aria-label="Choose theme" title="Choose theme">
      <Palette size={18} /><span>Theme</span>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog-content theme-picker">
        <Dialog.Title>Choose theme</Dialog.Title>
        <Dialog.Description className="muted">Applies to all your tables in this browser.</Dialog.Description>
        <Dialog.Close className="icon-button dialog-close" aria-label="Close"><X size={18} /></Dialog.Close>
        <div className="theme-options">
          {themes.map(({ id, name, palette }) => <Dialog.Close key={id} className="theme-option"
            data-theme={id} aria-pressed={theme === id} onClick={() => choose(id)}>
            <span className="theme-sample" aria-hidden="true"><span className="brand-mark" /></span>
            <span>{name}<small>{palette}</small></span>
            {theme === id && <Check size={19} aria-hidden="true" />}
          </Dialog.Close>)}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
