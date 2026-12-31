import { expect, test, type Page } from "@playwright/test"

async function measureStage(page: Page) {
  return page.evaluate(() => {
    const stage = document.querySelector(".poker-stage")!
    const felt = stage.querySelector(".felt-area")!
    const dock = stage.querySelector(".stage-dock")!
    const feltBox = felt.getBoundingClientRect()
    const dockBox = dock.getBoundingClientRect()
    return {
      dockInsideStage: stage.contains(dock),
      standaloneControlsOutsideStage: document.querySelectorAll(".table-column > .controls").length,
      feltTop: Math.round(feltBox.top),
      feltHeight: Math.round(feltBox.height),
      dockTop: Math.round(dockBox.top),
      dockHeight: Math.round(dockBox.height),
      dockOverflow: dock.scrollHeight > dock.clientHeight + 1,
      docOverflowX: document.documentElement.scrollWidth > window.innerWidth,
      docScrollHeight: document.documentElement.scrollHeight,
    }
  })
}

test("integrated bottom action dock prevents relayout and right panel opens as a mobile drawer", async ({ browser, baseURL }) => {
  const desktop = await browser.newContext({ baseURL, viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" })
  const mobile = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" })
  const host = await desktop.newPage()
  const guest = await mobile.newPage()
  const errors: string[] = []
  for (const page of [host, guest]) page.on("pageerror", (error) => errors.push(error.message))

  try {
    await host.goto("/")
    await host.getByRole("button", { name: "Create room" }).click()
    const dialog = host.getByRole("dialog")
    await dialog.getByLabel("Room name").fill("Responsive QA")
    await dialog.getByLabel("Seats").selectOption("2")
    await dialog.getByLabel("Starting chips").fill("40")
    await dialog.getByRole("button", { name: "Create room" }).click()
    await expect(host.getByRole("heading", { name: "Responsive QA" })).toBeVisible()

    // Desktop has inline sidebar and no drawer button
    await expect(host.getByRole("complementary", { name: "Room details" })).toBeVisible()
    await expect(host.getByRole("button", { name: "Room details" })).toHaveCount(0)

    const invitation = await host.getByLabel("Invitation address").inputValue()
    await guest.goto(invitation)
    await guest.getByRole("button", { name: "Join room" }).click()
    await expect(guest.getByRole("heading", { name: "Responsive QA" })).toBeVisible()
    await expect(host.getByText("2 online")).toBeVisible()

    // Mobile hides inline sidebar and exposes the right drawer trigger
    await expect(guest.getByRole("complementary", { name: "Room details" })).toHaveCount(0)
    const drawerTrigger = guest.getByRole("button", { name: "Room details" })
    await expect(drawerTrigger).toBeVisible()
    await drawerTrigger.click()
    const drawer = guest.getByRole("dialog", { name: "Room details" })
    await expect(drawer).toBeVisible()
    const drawerBox = await drawer.boundingBox()
    expect(drawerBox).not.toBeNull()
    expect(Math.abs((drawerBox!.x + drawerBox!.width) - 390)).toBeLessThanOrEqual(1)
    await expect(drawer.getByText("2 online")).toBeVisible()
    await expect(drawer.getByRole("button", { name: "Copy invite link" })).toBeVisible()
    await guest.keyboard.press("Escape")
    await expect(drawer).toBeHidden()

    // Measure desktop pre-game layout before starting
    const desktopPreGame = await measureStage(host)
    expect(desktopPreGame).toMatchObject({
      dockInsideStage: true,
      standaloneControlsOutsideStage: 0,
      dockOverflow: false,
      docOverflowX: false,
    })
    expect(desktopPreGame.docScrollHeight).toBeLessThanOrEqual(720)

    await host.getByRole("button", { name: "Start game", exact: true }).click()

    // Host's turn (with inline raise slider + presets) vs guest waiting on mobile
    await expect(host.getByRole("heading", { name: "Your turn" })).toBeVisible()
    await expect(guest.getByText("Hand 1", { exact: true })).toBeVisible()
    await expect(guest.getByRole("button", { name: "Room details" })).toBeVisible()

    const desktopActive = await measureStage(host)
    expect(desktopActive.dockInsideStage).toBe(true)
    expect(desktopActive.standaloneControlsOutsideStage).toBe(0)
    expect(desktopActive.dockOverflow).toBe(false)
    expect(desktopActive.docScrollHeight).toBeLessThanOrEqual(720)
    expect(Math.abs(desktopActive.feltHeight - desktopPreGame.feltHeight)).toBeLessThanOrEqual(1)
    expect(Math.abs(desktopActive.feltTop - desktopPreGame.feltTop)).toBeLessThanOrEqual(1)
    expect(Math.abs(desktopActive.dockHeight - desktopPreGame.dockHeight)).toBeLessThanOrEqual(1)

    const mobileWaiting = await measureStage(guest)
    expect(mobileWaiting).toMatchObject({
      dockInsideStage: true,
      standaloneControlsOutsideStage: 0,
      dockOverflow: false,
      docOverflowX: false,
    })
    expect(mobileWaiting.docScrollHeight).toBeLessThanOrEqual(844)

    // Host goes all-in -> turns swap: desktop becomes waiting, mobile becomes active (no raise slider, only Fold / Call)
    await host.getByRole("button", { name: "All in", exact: true }).click()
    await host.getByRole("button", { name: "All in to 4 BB" }).click()
    await expect(guest.getByRole("heading", { name: "Your turn" })).toBeVisible()

    const desktopWaiting = await measureStage(host)
    expect(Math.abs(desktopWaiting.feltHeight - desktopActive.feltHeight)).toBeLessThanOrEqual(1)
    expect(Math.abs(desktopWaiting.feltTop - desktopActive.feltTop)).toBeLessThanOrEqual(1)
    expect(Math.abs(desktopWaiting.dockHeight - desktopActive.dockHeight)).toBeLessThanOrEqual(1)

    const mobileActive = await measureStage(guest)
    expect(mobileActive.dockOverflow).toBe(false)
    expect(mobileActive.docScrollHeight).toBeLessThanOrEqual(844)
    expect(Math.abs(mobileActive.feltHeight - mobileWaiting.feltHeight)).toBeLessThanOrEqual(1)
    expect(Math.abs(mobileActive.feltTop - mobileWaiting.feltTop)).toBeLessThanOrEqual(1)
    expect(Math.abs(mobileActive.dockHeight - mobileWaiting.dockHeight)).toBeLessThanOrEqual(1)

    // Mobile drawer tabs work during active play (History / Players / Invite)
    await guest.getByRole("button", { name: "Room details" }).click()
    await expect(drawer).toBeVisible()
    await expect(drawer.getByRole("region", { name: "Action history" })).toContainText("All in 35")
    await drawer.getByRole("button", { name: "Players (2)" }).click()
    await expect(drawer.getByRole("list", { name: "Seated players" }).getByRole("listitem")).toHaveCount(2)
    await drawer.getByRole("button", { name: "Invite" }).click()
    await expect(drawer.getByRole("button", { name: "Copy invite link" })).toBeVisible()
    await drawer.getByRole("button", { name: "Close room details" }).click()
    await expect(drawer).toBeHidden()

    // Guest calls all-in -> showdown / game complete (host may see "Start another game" integrated in dock)
    await guest.getByRole("button", { name: "Call 3 BB" }).click()
    await expect(host.getByRole("heading", { name: /Hand complete|Game complete/ })).toBeVisible()
    await expect(guest.getByRole("heading", { name: /Hand complete|Game complete/ })).toBeVisible()

    const desktopResult = await measureStage(host)
    expect(desktopResult.standaloneControlsOutsideStage).toBe(0)
    expect(desktopResult.docScrollHeight).toBeLessThanOrEqual(720)
    expect(Math.abs(desktopResult.feltHeight - desktopActive.feltHeight)).toBeLessThanOrEqual(1)
    expect(Math.abs(desktopResult.dockHeight - desktopActive.dockHeight)).toBeLessThanOrEqual(1)

    const mobileResult = await measureStage(guest)
    expect(mobileResult.standaloneControlsOutsideStage).toBe(0)
    expect(mobileResult.docOverflowX).toBe(false)
    expect(Math.abs(mobileResult.feltHeight - mobileWaiting.feltHeight)).toBeLessThanOrEqual(1)
    expect(Math.abs(mobileResult.dockHeight - mobileWaiting.dockHeight)).toBeLessThanOrEqual(1)

    // Resizing from mobile to desktop auto-closes drawer and restores inline sidebar
    await guest.getByRole("button", { name: "Room details" }).click()
    await expect(drawer).toBeVisible()
    await guest.setViewportSize({ width: 1280, height: 720 })
    await expect(drawer).toBeHidden()
    await expect(guest.getByRole("complementary", { name: "Room details" })).toBeVisible()
    await guest.setViewportSize({ width: 390, height: 844 })
    await expect(guest.getByRole("complementary", { name: "Room details" })).toHaveCount(0)
    await expect(guest.getByRole("button", { name: "Room details" })).toBeVisible()

    expect(errors).toEqual([])
  } finally {
    await Promise.all([desktop.close(), mobile.close()])
  }
})
