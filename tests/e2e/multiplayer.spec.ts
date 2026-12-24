import { expect, test } from "@playwright/test"

test("two players join, complete hands, reload and see persistent results", async ({ browser, baseURL }) => {
  const desktop = await browser.newContext({ baseURL, viewport: { width: 1380, height: 920 } })
  const mobile = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const host = await desktop.newPage()
  const guest = await mobile.newPage()
  const errors: string[] = []
  for (const page of [host, guest]) page.on("pageerror", (error) => errors.push(error.message))

  try {
    await host.goto("/")
    await host.getByRole("button", { name: "Create room" }).click()
    const dialog = host.getByRole("dialog")
    await dialog.getByLabel("Room name").fill("Friday Poker")
    await dialog.getByLabel("Seats").selectOption("2")
    await dialog.getByRole("button", { name: "Create room" }).click()
    await expect(host.getByRole("heading", { name: "Friday Poker" })).toBeVisible()
    const invitation = await host.getByLabel("Invitation address").inputValue()
    await guest.goto(invitation)
    await guest.getByRole("button", { name: "Join room" }).click()
    await expect(guest.getByRole("heading", { name: "Friday Poker" })).toBeVisible()
    await expect(host.getByText("2 online")).toBeVisible()
    await host.getByRole("button", { name: "Start game", exact: true }).click()

    await expect(host.getByRole("heading", { name: "Your turn" })).toBeVisible()
    await expect(guest.getByTestId("opponent-seat").getByLabel("Hidden card")).toHaveCount(2)
    await expect(host.getByTestId("your-seat").getByLabel("Your cards")).toBeVisible()
    await host.getByRole("button", { name: "Fold", exact: true }).click()
    await expect(guest.getByRole("heading", { name: "Hand complete" })).toBeVisible()
    await expect(guest.getByText("+10 chips")).toBeVisible()

    await expect(guest.getByText("Hand 2", { exact: true })).toBeVisible()
    await guest.reload()
    await expect(guest.getByRole("heading", { name: "Your turn" })).toBeVisible()
    await expect(guest.getByTestId("your-seat").getByLabel("Your cards")).toBeVisible()
    await guest.getByRole("button", { name: "Call 5", exact: true }).click()
    await host.getByRole("button", { name: "Check", exact: true }).click()
    await expect(guest.getByText("Flop", { exact: true })).toBeVisible()
    for (let street = 0; street < 3; street++) {
      await host.getByRole("button", { name: "Check", exact: true }).click()
      await guest.getByRole("button", { name: "Check", exact: true }).click()
    }
    await expect(host.getByRole("heading", { name: "Hand complete" })).toBeVisible()
    await expect(host.getByTestId("opponent-seat").getByLabel("Hidden card")).toHaveCount(0)
    await expect(guest.getByRole("heading", { name: "Hand complete" })).toBeVisible()
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

    await guest.getByRole("button", { name: "Room leaderboard" }).click()
    await expect(guest.getByRole("heading", { name: "Room leaderboard" })).toBeVisible()
    await expect(guest.getByRole("table").locator("tbody tr")).toHaveCount(2)
    await expect(guest.getByRole("table").locator("tbody tr td:nth-child(3)")).toHaveText(["2", "2"])
    await guest.reload()
    await expect(guest.getByRole("table").locator("tbody tr")).toHaveCount(2)
    await guest.getByRole("link", { name: "Leaderboard", exact: true }).click()
    await expect(guest.getByRole("heading", { name: "Leaderboard", exact: true })).toBeVisible()
    await expect(guest.getByRole("table").locator("tbody tr").first()).toBeVisible()

    await guest.goto("/profile")
    await guest.getByLabel("Display name").fill("River Fox")
    await guest.getByRole("button", { name: "plum" }).click()
    await guest.getByRole("button", { name: "Save profile" }).click()
    await expect(guest.getByRole("heading", { name: "River Fox" })).toBeVisible()
    await expect(guest.getByRole("heading", { name: "Session results" })).toBeVisible()
    await expect(guest.getByRole("cell", { name: /Friday Poker/ })).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await Promise.all([desktop.close(), mobile.close()])
  }
})
