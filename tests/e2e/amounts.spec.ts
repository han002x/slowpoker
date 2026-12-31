import { expect, test } from "@playwright/test"

test("fractional BB amounts preserve small bets and exact raise increments", async ({ browser, baseURL }) => {
  const host = await browser.newPage({ baseURL, viewport: { width: 320, height: 568 } })
  const guest = await browser.newPage({ baseURL })
  try {
    await host.goto("/")
    await host.getByRole("button", { name: "Create room" }).click()
    const dialog = host.getByRole("dialog")
    await dialog.getByLabel("Room name").fill("Deep stacks")
    await dialog.getByLabel("Starting chips").fill("100000")
    await dialog.getByLabel("Small blind").fill("1")
    await dialog.getByLabel("Big blind").fill("300")
    await dialog.getByRole("button", { name: "Create room" }).click()
    await guest.goto(await host.getByLabel("Invitation address").inputValue())
    await guest.getByRole("button", { name: "Join room" }).click()
    await host.getByRole("button", { name: "Start game" }).click()
    const seat = host.getByTestId("your-seat")
    await expect(seat.locator(".seat-stack")).toHaveText("333.33 BB")
    await expect(seat.locator(".seat-bet")).toContainText("<0.01 BB")
    expect(await seat.locator(".seat-stack").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await host.getByRole("button", { name: "Raise…" }).click()
    const slider = host.getByRole("slider")
    await slider.press("ArrowRight")
    await expect(slider).toHaveAttribute("aria-valuetext", "2 BB (601 chips)")
    await expect(host.getByText("601 chips", { exact: true })).toBeVisible()
    await host.getByRole("button", { name: "Raise to 2 BB" }).click()
    await expect(guest.getByRole("region", { name: "Action history" })).toContainText("Raised to 601 chips")
  } finally {
    await Promise.all([host.close(), guest.close()])
  }
})
