import { expect, test } from "@playwright/test"
import type { GameView, Profile } from "../../src/shared/contracts"

test("eight guests join, play an all-in hand, and see their results", async ({ browser, baseURL }) => {
  test.setTimeout(75_000)
  const contexts = await Promise.all(Array.from({ length: 8 }, (_, index) => browser.newContext({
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
    expect(new Set(players.map(({ profile }) => profile.publicId)).size).toBe(8)

    const [{ page: host }, ...guests] = players
    await host.getByRole("button", { name: "Create room" }).click()
    const dialog = host.getByRole("dialog")
    await dialog.getByLabel("Room name").fill("Eight-seat QA")
    await dialog.getByLabel("Seats").selectOption("8")
    await dialog.getByLabel("Starting chips").fill("20")
    await dialog.getByRole("button", { name: "Create room" }).click()
    await host.getByRole("button", { name: "Room details" }).click()
    const invitation = await host.getByLabel("Invitation address").inputValue()
    await Promise.all(guests.map(async ({ page }) => {
      await page.goto(invitation)
      await page.getByRole("button", { name: "Join room" }).click()
      await expect(page.getByRole("heading", { name: "Eight-seat QA" })).toBeVisible()
    }))
    await expect(host.getByText("8 online", { exact: true })).toBeVisible()
    await host.getByRole("button", { name: "Close room details" }).click()
    const start = host.waitForResponse((response) => response.url().endsWith("/start") && response.ok())
    await host.getByRole("button", { name: "Start game", exact: true }).click()
    const { gameId } = await (await start).json()
    const gameUrl = `/api/games/${gameId}`
    await Promise.all(players.map(async ({ page }) => {
      await expect(page.getByTestId("opponent-seat")).toHaveCount(7)
      await expect(page.getByTestId("opponent-seat").getByLabel("Hidden card")).toHaveCount(14)
      await expect(page.getByTestId("your-seat").locator(".card-revealed")).toHaveCount(2)
    }))

    for (const { page } of players.slice(0, 3)) {
      const layout = await page.locator(".felt-area").evaluate((felt) => {
        const board = felt.querySelector(".board")!.getBoundingClientRect()
        const stage = felt.closest(".poker-stage")!.getBoundingClientRect()
        const overlaps = (left: DOMRect, right: DOMRect) =>
          Math.min(left.right, right.right) - Math.max(left.left, right.left) > 2
          && Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top) > 2
        return {
          width: innerWidth,
          coveredStatuses: Array.from(felt.querySelectorAll(".avatar-status")).filter((dot) => {
            const marker = dot.closest(".seat-badge")!.querySelector(".dealer-button, .blind-token")
            return marker && overlaps(dot.getBoundingClientRect(), marker.getBoundingClientRect())
          }).length,
          collisions: Array.from(felt.querySelectorAll(".seat-badge, .hole-cards")).filter((element) =>
            overlaps(element.getBoundingClientRect(), board)).map((element) => element.parentElement!.textContent),
          clipped: Array.from(felt.querySelectorAll(".seat-badge, .hole-cards")).filter((element) => {
            const box = element.getBoundingClientRect()
            return box.left < stage.left || box.right > stage.right || box.top < stage.top || box.bottom > stage.bottom
          }).map((element) => element.parentElement!.textContent),
          overflow: document.documentElement.scrollWidth > innerWidth,
        }
      })
      expect(layout, `Poker table at ${layout.width}px`).toMatchObject({
        collisions: [], clipped: [], coveredStatuses: 0, overflow: false,
      })
    }

    const renamed = "QA River Player"
    const profilePage = await contexts[0].newPage()
    await profilePage.goto("/profile")
    await profilePage.getByLabel("Display name").fill(renamed)
    await profilePage.getByRole("button", { name: "Save profile" }).click()
    await expect(profilePage.getByRole("heading", { name: renamed })).toBeVisible()
    await profilePage.close()
    const observer = guests[0].page
    await observer.getByRole("button", { name: "Room details" }).click()
    await observer.getByRole("button", { name: "Players (8)" }).click()
    await expect(observer.getByRole("list", { name: "Seated players" }).getByText(renamed)).toBeVisible()
    await observer.getByRole("button", { name: "History", exact: true }).click()
    await observer.getByRole("button", { name: "Close room details" }).click()
    await expect(observer.getByTestId("opponent-seat").getByText(renamed)).toBeVisible({ timeout: 3000 })

    let game = await (await host.request.get(gameUrl)).json() as GameView
    for (let turn = 0; turn < 8; turn++) {
      const actor = game.players.find((player) => player.seat === game.actor)
      const player = players.find(({ profile }) => profile.id === actor?.id)!
      await expect(player.page.getByRole("heading", { name: "Your turn" })).toBeVisible()
      const action = player.page.waitForResponse((response) => response.url().endsWith("/actions") && response.ok())
      const allIn = player.page.getByRole("button", { name: "All in", exact: true })
      await expect(allIn).toBeInViewport({ ratio: 1 })
      await allIn.click()
      game = await (await action).json() as GameView
    }
    expect(game.board).toHaveLength(5)
    expect(game.result?.pot).toBe(160)
    expect(game.result?.awards.reduce((sum, award) => sum + award.chips, 0)).toBe(160)
    expect(game.players.reduce((sum, player) => sum + player.stack, 0)).toBe(160)
    const resultHeading = game.phase === "completed" ? "Game complete" : "Hand complete"
    await Promise.all(players.map(async ({ page }, index) => {
      await expect(page.getByRole("heading", { name: resultHeading })).toBeVisible()
      await expect(page.locator(".community .card-revealed")).toHaveCount(5)
      if (index < 2) await page.getByRole("button", { name: "Room details" }).click()
      await expect(page.getByRole("region", { name: "Action history" }).getByRole("listitem")).toHaveCount(8)
      if (index < 2) await page.getByRole("button", { name: "Close room details" }).click()
    }))

    await host.getByRole("button", { name: "Room leaderboard" }).click()
    await expect(host.getByRole("heading", { name: "Room leaderboard" })).toBeVisible()
    await expect(host.getByRole("table").locator("tbody tr")).toHaveCount(8)
    await host.setViewportSize({ width: 390, height: 844 })
    await expect(host.getByRole("table").locator("tbody tr").last()).toBeInViewport({ ratio: 1 })
    await host.reload()
    await expect(host.getByRole("table").locator("tbody tr td:nth-child(3)")).toHaveText(Array(8).fill("1"))
    expect(errors).toEqual([])
  } finally {
    await Promise.all(contexts.map((context) => context.close()))
  }
})

test("a stalled room poll times out and recovers automatically", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Create room" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Room name").fill("Connection QA")
  await dialog.getByRole("button", { name: "Create room" }).click()
  await expect(page.getByText("1 online", { exact: true })).toBeVisible()

  // Leaving this request pending simulates a connection that neither responds nor fails.
  await page.route("**/api/rooms/*/sync", () => {}, { times: 1 })
  await expect(page.getByText("Reconnecting…", { exact: true })).toBeVisible()
  await expect(page.getByTestId("your-seat").locator(".avatar-status")).toHaveCount(0)
  await expect(page.getByText("1 online", { exact: true })).toBeVisible()
  await expect(page.getByTestId("your-seat").getByRole("img", { name: "Active" })).toBeVisible()
  await expect(page.getByRole("alert")).toHaveCount(0)
})
