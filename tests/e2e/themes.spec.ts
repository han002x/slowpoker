import { expect, test } from "@playwright/test"

test("the chosen theme follows navigation, reloads and other tabs", async ({ page, context }) => {
  await page.goto("/")
  const root = page.locator("html")
  const picker = page.getByRole("button", { name: "Choose theme" })
  await expect(root).toHaveAttribute("data-theme", "clubhouse")
  await expect(root).toHaveCSS("background-color", "rgb(11, 28, 25)")
  const other = await context.newPage()
  await other.goto("/profile")
  await expect(other.getByLabel("Display name")).toBeVisible()
  await picker.press("Enter")
  await expect(page.getByRole("button", { name: /Clubhouse/ })).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: /After Hours/ }).press("Enter")
  await expect(page.getByRole("dialog")).toBeHidden()
  await expect(root).toHaveCSS("background-color", "rgb(8, 15, 29)")
  await expect(other.locator("html")).toHaveAttribute("data-theme", "after-hours")
  await page.getByRole("link", { name: "Leaderboard" }).click()
  await expect(page.getByRole("heading", { name: "Leaderboard", exact: true })).toBeVisible()
  await page.reload()
  await expect(root).toHaveAttribute("data-theme", "after-hours")
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#080f1d")
  await picker.click()
  await expect(page.getByRole("button", { name: /After Hours/ })).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: /Clubhouse/ }).click()
  await expect(other.locator("html")).toHaveAttribute("data-theme", "clubhouse")
})

test("the mobile header fits both themes even with storage blocked", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", {
    get() { throw new DOMException("Storage disabled", "SecurityError") },
  }))
  await page.goto("/")
  await expect(page.getByRole("button", { name: "Create room" })).toBeVisible()
  for (const theme of ["clubhouse", "after-hours"]) {
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme)
    await page.evaluate(async () => { await document.fonts.ready })
    for (const width of [320, 371, 375, 390, 411]) {
      await page.setViewportSize({ width, height: 667 })
      const controls = page.locator("header a, header button")
      const edges = await controls.evaluateAll(nodes => nodes.map(node => {
        const { left, right } = node.getBoundingClientRect()
        return { left, right }
      }))
      expect(edges).toHaveLength(5)
      for (const [i, edge] of edges.entries()) {
        expect(edge.left).toBeGreaterThanOrEqual(edges[i - 1]?.right ?? 0)
        expect(edge.right).toBeGreaterThan(edge.left)
        expect(edge.right).toBeLessThanOrEqual(width)
      }
    }
    if (theme === "clubhouse") {
      await page.getByRole("button", { name: "Choose theme" }).click()
      await page.getByRole("button", { name: /After Hours/ }).click()
    }
  }
})
