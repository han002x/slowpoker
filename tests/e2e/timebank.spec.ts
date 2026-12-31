import { expect, test } from "@playwright/test"
import type { GameView } from "../../src/shared/contracts"

test("players can spend a timebank extension from the raise sheet", async ({ page: host, browser, baseURL }) => {
  const guestContext = await browser.newContext({ baseURL })
  const guest = await guestContext.newPage()
  try {
    await host.setViewportSize({ width: 390, height: 844 })
    await host.goto("/")
    await host.getByRole("button", { name: "Create room" }).click()
    const roomSettings = host.getByRole("dialog")
    await roomSettings.getByLabel("Room name").fill("Timebank Poker")
    await roomSettings.getByRole("checkbox", { name: /Timebank/ }).check()
    await expect(roomSettings.getByLabel("Player time per turn")).toHaveValue("45")
    await expect(roomSettings.getByLabel("Extensions per player")).toHaveValue("3")
    await expect(roomSettings.getByLabel("Seconds per extension")).toHaveValue("20")
    await roomSettings.getByRole("button", { name: "Create room" }).click()
    await expect(host.getByText("Timebank 3 × 20s per player")).toBeVisible()

    await host.getByRole("button", { name: "Room details" }).click()
    await guest.goto(await host.getByLabel("Invitation address").inputValue())
    await host.getByRole("button", { name: "Close room details" }).click()
    await guest.getByRole("button", { name: "Join room" }).click()
    await expect(guest.getByRole("heading", { name: "Timebank Poker" })).toBeVisible()
    const initial = host.waitForResponse((response) => /\/api\/games\/[^/?]+$/.test(response.url()) && response.ok())
    await host.getByRole("button", { name: "Start game", exact: true }).click()
    const before: GameView = await (await initial).json()
    await host.getByRole("button", { name: "Raise…", exact: true }).click()
    const raise = host.getByRole("dialog", { name: "Raise to" })
    await raise.getByRole("button", { name: "Increase raise" }).click()

    const updated = host.waitForResponse((response) => response.url().endsWith("/timebank") && response.ok())
    const guestUpdated = guest.waitForResponse(async (response) =>
      /\/api\/games\/[^/?]+$/.test(response.url()) && response.ok() && (await response.json() as GameView).timebank?.active === true,
    )
    await raise.getByRole("button", { name: "Timebank +20s · 3 left" }).click()
    const after: GameView = await (await updated).json()
    expect(after.deadline).toBe(before.deadline! + 20_000)
    await expect(raise.getByRole("button", { name: "Timebank used · 2 left" })).toBeDisabled()
    await expect(raise.getByRole("button", { name: "Raise to 3 BB", exact: true })).toBeVisible()
    expect(await (await guestUpdated).json()).toMatchObject({
      deadline: after.deadline, timebank: { active: true, remaining: 3 },
    })

    await host.reload()
    await expect(host.getByRole("button", { name: "Timebank used · 2 left" })).toBeDisabled()
  } finally {
    await guestContext.close()
  }
})
