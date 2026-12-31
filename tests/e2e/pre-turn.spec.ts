import { expect, test, type APIRequestContext } from "@playwright/test"
import type { PlayerAction } from "../../src/game/types"

test("private pre-turn toggles, sizing and undo survive refresh and yield to live play", async ({ browser, baseURL }) => {
  const host = await browser.newPage({ baseURL })
  const guest = await browser.newPage({ baseURL, viewport: { width: 1280, height: 800 } })
  try {
    await host.goto("/")
    await host.getByRole("button", { name: "Create room" }).click()
    const dialog = host.getByRole("dialog")
    await dialog.getByLabel("Room name").fill("Pre-turn table")
    await dialog.getByRole("button", { name: "Create room" }).click()
    await guest.goto(await host.getByLabel("Invitation address").inputValue())
    await guest.getByRole("button", { name: "Join room" }).click()
    await host.getByRole("button", { name: "Start game" }).click()
    const actions = guest.getByRole("group", { name: "Pre-turn actions" })
    const toggle = actions.getByRole("button", { name: "Check / Fold" })
    const saved = () => guest.waitForResponse((response) => response.url().endsWith("/pre-turn") && response.ok())
    await expect(toggle).toBeVisible()
    const felt = await guest.locator(".felt-area").boundingBox()
    await Promise.all([saved(), toggle.press("Space")])
    await expect(toggle).toBeFocused()
    await expect(toggle).toHaveAttribute("aria-pressed", "true")
    await Promise.all([saved(), toggle.press("Enter")])
    await expect(toggle).toHaveAttribute("aria-pressed", "false")
    // Hold the first write until after Undo to exercise real request ordering.
    let release!: () => void
    const held = new Promise<void>((resolve) => { release = resolve })
    await guest.route("**/pre-turn", async route => {
      await held
      await route.continue()
    }, { times: 1 })
    const started = guest.waitForRequest(request => request.url().endsWith("/pre-turn"))
    await actions.getByRole("button", { name: "Call Any" }).click()
    await started
    const cleared = guest.waitForResponse(response => response.url().endsWith("/pre-turn")
      && response.request().postDataJSON().action === null && response.ok())
    await guest.getByRole("button", { name: "Undo" }).click()
    release()
    await cleared
    await guest.reload()
    await expect(toggle).toBeVisible()
    await expect(actions.getByRole("button", { pressed: true })).toHaveCount(0)
    await Promise.all([saved(), actions.getByRole("button", { name: "Raise" }).click()])
    await Promise.all([saved(), guest.getByRole("button", { name: "Increase raise" }).click()])
    await expect(actions).toContainText("Raise to 3 BB")
    expect(await guest.locator(".felt-area").boundingBox()).toEqual(felt)
    await guest.reload()
    await expect(guest.getByRole("slider")).toHaveValue("30")
    await Promise.all([saved(), guest.getByRole("button", { name: "Undo" }).click()])
    await expect(guest.getByRole("slider")).toHaveCount(0)
    await guest.setViewportSize({ width: 320, height: 568 })
    const raise = actions.getByRole("button", { name: "Raise…" })
    await raise.click()
    const sheet = guest.getByRole("dialog", { name: "Raise to" })
    await sheet.getByRole("button", { name: "3 BB", exact: true }).click()
    await Promise.all([saved(), sheet.getByRole("button", { name: "Raise to 3 BB" }).click()])
    await expect(sheet).toBeHidden()
    await expect(actions.getByRole("button", { pressed: true })).toContainText("3 BB")
    expect(await actions.locator(".preturn-text").evaluateAll(nodes => nodes.every(n => n.scrollWidth <= n.clientWidth))).toBe(true)
    await Promise.all([saved(), actions.getByRole("button", { name: "Call Any" }).click()])
    await expect(actions.getByRole("button", { pressed: true })).toHaveText(/Call Any/)
    await Promise.all([saved(), guest.getByRole("button", { name: "Undo" }).click()])
    await raise.click()
    await expect(sheet).toBeVisible()
    await host.getByRole("button", { name: "Raise to 2 BB" }).click()
    await expect(sheet).toBeHidden()
    await expect(actions).toHaveCount(0)
    await expect(guest.getByRole("button", { name: "Call 1 BB" })).toBeVisible()
    await expect(guest.getByRole("alert")).toHaveCount(0)
  } finally {
    await Promise.all([host.close(), guest.close()])
  }
})

test("a mobile raise draft survives a call and a later bet cancels the saved target", async ({ page, browser, baseURL }) => {
  const [small, big] = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })])
  try {
    await page.request.post("/api/session")
    const room = await (await page.request.post("/api/rooms", {
      data: { name: "Three handed", capacity: 3, startingChips: 1000, smallBlind: 5, bigBlind: 10 },
    })).json()
    for (const peer of [small, big]) {
      await peer.request.post("/api/session")
      await peer.request.post("/api/rooms/join", { data: { code: room.code } })
    }
    const { gameId } = await (await page.request.post(`/api/rooms/${room.id}/start`)).json()
    const act = async (player: APIRequestContext, version: number, action: PlayerAction) => {
      const result = await player.post(`/api/games/${gameId}/actions`, {
        data: { id: crypto.randomUUID(), version, action },
      })
      expect(result.ok()).toBe(true)
    }
    // Seat two is the big blind. The button calls, then the small blind raises.
    const guest = await big.newPage()
    await guest.setViewportSize({ width: 390, height: 844 })
    await guest.goto(`/room/${room.id}`)
    await guest.getByRole("button", { name: "Raise…" }).click()
    const sheet = guest.getByRole("dialog")
    await sheet.getByRole("button", { name: "2.5 BB", exact: true }).click()
    await act(page.request, 0, { type: "call" })
    await expect(guest.locator(".pot-value")).toHaveText("2.5 BB")
    const saved = guest.waitForResponse(response => response.url().endsWith("/pre-turn") && response.ok())
    await sheet.getByRole("button", { name: "Raise to 2.5 BB" }).click()
    await saved
    await act(small.request, 1, { type: "raise", amount: 30 })
    await expect(guest.getByRole("heading", { name: "Your turn" })).toBeVisible()
    await expect(guest.getByRole("button", { name: "Call 2 BB" })).toBeVisible()
    await expect(guest.getByRole("button", { name: "Undo" })).toHaveCount(0)
  } finally {
    await Promise.all([small.close(), big.close()])
  }
})
