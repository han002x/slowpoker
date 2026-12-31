import { expect, test } from "@playwright/test"
import type { GameView } from "../../src/shared/contracts"

test("pre-flop all-in plays the Dealer's Squeeze + Broadcast run-out without spoiling the winner", async ({ browser, baseURL }) => {
  test.setTimeout(60_000)
  const desktop = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    reducedMotion: "no-preference",
  })
  const mobile = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "no-preference",
  })
  const host = await desktop.newPage()
  const guest = await mobile.newPage()
  const errors: string[] = []
  for (const page of [host, guest]) page.on("pageerror", (error) => errors.push(error.message))

  try {
    await host.goto("/")
    await host.getByRole("button", { name: "Create room" }).click()
    const dialog = host.getByRole("dialog")
    await dialog.getByLabel("Room name").fill("All-in Sweat")
    await dialog.getByLabel("Seats").selectOption("2")
    await dialog.getByLabel("Starting chips").fill("200")
    await dialog.getByRole("button", { name: "Create room" }).click()
    await expect(host.getByRole("heading", { name: "All-in Sweat" })).toBeVisible()

    const invitation = await host.getByLabel("Invitation address").inputValue()
    await guest.goto(invitation)
    await guest.getByRole("button", { name: "Join room" }).click()
    await expect(host.getByText("2 online")).toBeVisible()

    const startRes = host.waitForResponse((response) => response.url().endsWith("/start") && response.ok())
    await host.getByRole("button", { name: "Start game", exact: true }).click()
    const { gameId } = await (await startRes).json()

    // Sound mute toggle works on the poker stage and persists across reloads
    const soundBtn = host.getByRole("button", { name: "Mute table sound" })
    await expect(soundBtn).toHaveAttribute("aria-pressed", "false")
    await soundBtn.click()
    await expect(host.getByRole("button", { name: "Unmute table sound" })).toHaveAttribute("aria-pressed", "true")
    const units = host.getByRole("button", { name: "Show amounts in big blinds" })
    await expect(units).toHaveAttribute("aria-pressed", "true")
    await units.click()
    await host.reload()
    await expect(units).toHaveAttribute("aria-pressed", "false")
    await expect(host.locator(".pot-value")).toHaveText("15")
    await expect(host.getByTestId("your-seat").locator(".seat-stack")).toHaveText("195")
    await expect(guest.locator(".pot-value")).toHaveText("1.5 BB")
    await expect(host.getByRole("button", { name: "Unmute table sound" })).toHaveAttribute("aria-pressed", "true")
    await host.getByRole("button", { name: "Unmute table sound" }).click()

    // Host goes all-in pre-flop, guest calls -> triggers full Pre-flop -> Flop -> Turn -> RIVER run-out
    await expect(host.getByRole("heading", { name: "Your turn" })).toBeVisible()
    await host.getByRole("button", { name: "All in", exact: true }).click()
    await host.getByRole("button", { name: "All in to 200" }).click()

    await expect(guest.getByRole("heading", { name: "Your turn" })).toBeVisible()
    const callRes = guest.waitForResponse((response) => response.url().endsWith("/actions") && response.ok())
    await guest.getByRole("button", { name: "Call 19 BB" }).click()
    const settled = await (await callRes).json() as GameView
    expect(settled.runout).toMatchObject({ from: "preflop" })
    expect(settled.board).toHaveLength(5)

    // Immediately after the call: spoiler-free run-out banner + live equity badges summing to 100%
    await expect(guest.getByRole("heading", { name: "All-in showdown" })).toBeVisible()
    await expect(guest.getByTestId("seat-equity")).toHaveCount(2)
    const initialPcts = await guest.getByTestId("seat-equity").evaluateAll((nodes) =>
      nodes.map((node) => Number.parseInt(node.querySelector(".seat-equity-pct")?.textContent ?? "0", 10)),
    )
    expect(initialPcts[0] + initialPcts[1]).toBe(100)

    // Wait for the River squeeze climax on desktop host
    const stage = host.getByRole("region", { name: "Poker table" })
    await expect(stage).toHaveAttribute("data-runout-stage", /river-ready|river-peel/, { timeout: 6_000 })
    await expect(host.locator(".river-broadcast-tag")).toBeVisible()
    await expect(host.locator(".card-peel-cover")).toHaveCount(1)

    // After the ~5.6s run-out completes, both players see the final showdown result and all 5 board cards
    const resultHeading = settled.phase === "completed" ? "Game complete" : "Hand complete"
    await expect(host.getByRole("heading", { name: resultHeading })).toBeVisible({ timeout: 8_000 })
    await expect(guest.getByRole("heading", { name: resultHeading })).toBeVisible({ timeout: 8_000 })
    await expect(host.locator(".community .card-revealed")).toHaveCount(5)
    await expect(guest.locator(".community .card-revealed")).toHaveCount(5)
    await expect(host.locator(".poker-stage .card-highlighted").first()).toBeVisible()
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expect(await host.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(720)
    expect(errors).toEqual([])
    expect(gameId).toBeTruthy()
  } finally {
    await Promise.all([desktop.close(), mobile.close()])
  }
})
