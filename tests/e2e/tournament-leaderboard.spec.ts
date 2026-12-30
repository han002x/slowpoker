import { expect, test } from "@playwright/test"
import type { GameView, Profile } from "../../src/shared/contracts"

test("nine players join a tournament room without layout overlap and view tournament ratings", async ({ browser, baseURL }) => {
  test.setTimeout(90_000)
  const contexts = await Promise.all(Array.from({ length: 9 }, (_, index) => browser.newContext({
    baseURL,
    reducedMotion: "reduce",
    viewport: index < 2 ? { width: 320 + index * 70, height: index === 0 ? 568 : 844 } : { width: 1280, height: 720 },
    isMobile: index < 2,
    hasTouch: index < 2,
  })))
  const errors: string[] = []
  try {
    const players = await Promise.all(contexts.map(async (context) => {
      const page = await context.newPage()
      page.on("pageerror", (error) => errors.push(error.message))
      const profile = page.waitForResponse((response) => response.url().endsWith("/api/profile") && response.ok())
      await page.goto("/")
      return { page, profile: await (await profile).json() as Profile }
    }))

    const [{ page: host }, ...guests] = players
    await host.getByRole("button", { name: "Create room" }).click()
    const dialog = host.getByRole("dialog")
    await dialog.getByLabel("Room name").fill("Nine-max SnG")
    await dialog.getByLabel("Seats").selectOption("9")
    await dialog.getByLabel("Starting chips").fill("20")
    await dialog.getByLabel("Small blind").fill("10")
    await dialog.getByLabel("Big blind").fill("20")
    await dialog.getByLabel("Game mode").selectOption("tournament")
    await dialog.getByRole("button", { name: "Create room" }).click()

    const invitation = await host.getByLabel("Invitation address").inputValue()
    await Promise.all(guests.map(async ({ page }) => {
      await page.goto(invitation)
      await page.getByRole("button", { name: "Join room" }).click()
      await expect(page.getByRole("heading", { name: "Nine-max SnG" })).toBeVisible()
    }))
    await expect(host.getByText("9 online", { exact: true })).toBeVisible()

    const start = host.waitForResponse((response) => response.url().endsWith("/start") && response.ok())
    await host.getByRole("button", { name: "Start game", exact: true }).click()
    const { gameId } = await (await start).json()
    const gameUrl = `/api/games/${gameId}`

    await Promise.all(players.map(async ({ page }) => {
      await expect(page.getByTestId("opponent-seat")).toHaveCount(8)
      await expect(page.getByTestId("your-seat").locator(".card-revealed")).toHaveCount(2)
    }))

    // Verify 9-seat layout across 320px, 390px, and 1280px viewports.
    for (const { page } of players.slice(0, 3)) {
      const layout = await page.locator(".felt-area").evaluate((felt) => {
        const board = felt.querySelector(".board")!.getBoundingClientRect()
        const stage = felt.closest(".poker-stage")!.getBoundingClientRect()
        const overlaps = (left: DOMRect, right: DOMRect) =>
          Math.min(left.right, right.right) - Math.max(left.left, right.left) > 2
          && Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top) > 2
        return {
          width: innerWidth,
          collisions: Array.from(felt.querySelectorAll(".seat-badge, .hole-cards")).filter((element) =>
            overlaps(element.getBoundingClientRect(), board)).map((element) => element.parentElement!.textContent),
          clipped: Array.from(felt.querySelectorAll(".seat-badge, .hole-cards")).filter((element) => {
            const box = element.getBoundingClientRect()
            return box.left < stage.left || box.right > stage.right || box.top < stage.top || box.bottom > stage.bottom
          }).map((element) => element.parentElement!.textContent),
          overflow: document.documentElement.scrollWidth > innerWidth,
        }
      })
      expect(layout, `9-seat poker table at ${layout.width}px`).toMatchObject({
        collisions: [], clipped: [], overflow: false,
      })
    }

    // Play out the tournament via API actions so every player finishes and triggers placements.
    let game = await (await host.request.get(gameUrl)).json() as GameView
    let guard = 0
    while (game.phase !== "completed" && guard++ < 80) {
      if (game.phase === "showdown") {
        await host.waitForTimeout(500)
        game = await (await host.request.get(gameUrl)).json() as GameView
        continue
      }
      const actor = game.players.find((player) => player.seat === game.actor)
      if (!actor) break
      const player = players.find(({ profile }) => profile.id === actor.id)!
      const actorView = await (await player.page.request.get(gameUrl)).json() as GameView
      if (actorView.phase === "completed" || actorView.phase === "showdown" || !actorView.legal) {
        game = actorView
        continue
      }
      const action = actorView.legal.allIn
        ? { type: "all_in" }
        : actorView.legal.call > 0
          ? { type: "call" }
          : { type: "check" }
      const res = await player.page.request.post(`${gameUrl}/actions`, {
        data: { id: crypto.randomUUID(), version: actorView.version, action },
      })
      if (res.status() === 409) {
        game = await (await host.request.get(gameUrl)).json() as GameView
        continue
      }
      expect(res.ok()).toBe(true)
      game = await res.json() as GameView
    }
    expect(game.phase).toBe("completed")

    // Open Tournament Room leaderboard and verify rating table, help dialog, and All-time mode toggle.
    await host.getByRole("button", { name: "Room leaderboard" }).click()
    await expect(host.getByRole("heading", { name: "Room leaderboard" })).toBeVisible()
    await expect(host.getByRole("columnheader", { name: "Rating ↓" })).toBeVisible()
    await expect(host.getByRole("table").locator("tbody tr")).toHaveCount(9)
    await expect(host.getByText("Weighted rating from completed tournament games (2–9 players).")).toBeVisible()

    // Top player should have a rating strictly above baseline 1000; last player below 1000.
    const firstRating = Number(await host.getByRole("table").locator("tbody tr").first().locator("td:last-child").textContent())
    const lastRating = Number(await host.getByRole("table").locator("tbody tr").last().locator("td:last-child").textContent())
    expect(firstRating).toBeGreaterThan(1000)
    expect(lastRating).toBeLessThan(1000)

    await host.getByRole("button", { name: "How ratings work" }).click()
    await expect(host.getByRole("dialog", { name: "How tournament ratings work" })).toBeVisible()
    await host.keyboard.press("Escape")

    await host.getByRole("button", { name: "All-time" }).click()
    await expect(host.getByRole("button", { name: "Tournament", exact: true })).toHaveAttribute("aria-pressed", "true")
    await host.getByRole("button", { name: "Net chips", exact: true }).click()
    await expect(host.getByRole("columnheader", { name: "Net chips ↓" })).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await Promise.all(contexts.map((context) => context.close()))
  }
})
