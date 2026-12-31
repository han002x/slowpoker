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

test("compact My tables truncates long room names and fits multiple rooms without clipping", async ({ browser, baseURL }) => {
  const desktop = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" })
  const partner = await browser.newContext({ baseURL })
  const page = await desktop.newPage()

  try {
    await page.goto("/")
    await expect(page.getByLabel("Player ID", { exact: true })).toHaveValue(/^[0-9A-F]{8}$/)
    const otherPage = await partner.newPage()
    await otherPage.goto("/")
    await expect(otherPage.getByLabel("Player ID", { exact: true })).toHaveValue(/^[0-9A-F]{8}$/)

    const longName = "Championship High Roller Table With Long"
    const names = [
      longName,
      "Sunday Turbo Series",
      "Heads-Up Practice",
      "Late Night Cash",
      "Clubhouse Deepstack",
    ]
    const created: { id: string; code: string; name: string }[] = []
    for (const name of names) {
      const res = await desktop.request.post("/api/rooms", {
        data: { name, capacity: 2, startingChips: 1000, smallBlind: 5, bigBlind: 10 },
      })
      expect(res.ok()).toBe(true)
      created.push(await res.json())
    }

    // Start the first two rooms so they appear as active "In progress" at the top
    for (const room of created.slice(0, 2)) {
      const joined = await partner.request.post("/api/rooms/join", { data: { code: room.code } })
      expect(joined.ok()).toBe(true)
      const started = await desktop.request.post(`/api/rooms/${room.id}/start`)
      expect(started.ok()).toBe(true)
    }

    await page.reload()
    const myTables = page.getByRole("region", { name: "My tables" })
    await expect(myTables).toBeVisible()
    await expect(myTables.locator(".my-tables-count")).toHaveText("5")
    const links = myTables.getByRole("link")
    await expect(links).toHaveCount(5)
    await expect(links.nth(0)).toHaveAttribute("title", longName)
    await expect(links.nth(0)).toContainText("In progress")
    await expect(links.nth(1)).toContainText("In progress")
    await expect(links.nth(2)).toContainText("Waiting")

    const desktopMetrics = await page.evaluate(() => {
      const list = document.querySelector(".my-tables-list")!
      const nameEl = document.querySelector(".my-table-name")!
      const style = getComputedStyle(nameEl)
      const rows = Array.from(document.querySelectorAll(".my-table-link")).map((el) => Math.round(el.getBoundingClientRect().height))
      return {
        docScrollHeight: document.documentElement.scrollHeight,
        listClientHeight: list.clientHeight,
        listScrollHeight: list.scrollHeight,
        whiteSpace: style.whiteSpace,
        textOverflow: style.textOverflow,
        truncated: nameEl.scrollWidth > nameEl.clientWidth,
        maxRowHeight: Math.max(...rows),
      }
    })
    expect(desktopMetrics.docScrollHeight).toBeLessThanOrEqual(800)
    expect(desktopMetrics.whiteSpace).toBe("nowrap")
    expect(desktopMetrics.textOverflow).toBe("ellipsis")
    expect(desktopMetrics.truncated).toBe(true)
    expect(desktopMetrics.maxRowHeight).toBeLessThanOrEqual(38)
    expect(desktopMetrics.listScrollHeight).toBeLessThanOrEqual(desktopMetrics.listClientHeight + 2)

    // Narrow mobile viewport checks: 44px touch targets, single-line truncation, no horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 })
    await myTables.scrollIntoViewIfNeeded()
    const mobileMetrics = await page.evaluate(() => {
      const nameEl = document.querySelector(".my-table-name")!
      const rows = Array.from(document.querySelectorAll(".my-table-link")).map((el) => Math.round(el.getBoundingClientRect().height))
      return {
        docOverflowX: document.documentElement.scrollWidth > window.innerWidth,
        truncated: nameEl.scrollWidth > nameEl.clientWidth,
        minRowHeight: Math.min(...rows),
      }
    })
    expect(mobileMetrics.docOverflowX).toBe(false)
    expect(mobileMetrics.truncated).toBe(true)
    expect(mobileMetrics.minRowHeight).toBeGreaterThanOrEqual(44)

    await links.nth(0).click()
    await expect(page.getByRole("heading", { name: longName })).toBeVisible()
  } finally {
    await Promise.all([desktop.close(), partner.close()])
  }
})
