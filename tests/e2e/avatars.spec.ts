import { expect, test } from "@playwright/test"

test("preset profile avatars filter by category, persist across reload, and render in rooms", async ({ page }) => {
  await page.goto("/profile")
  await expect(page.getByLabel("Display name")).toBeVisible()

  const tabs = page.getByRole("tablist", { name: "Avatar categories" })
  const options = page.locator(".avatar-option")

  await expect(tabs.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true")
  await expect(options).toHaveCount(30)

  await tabs.getByRole("tab", { name: "Poker" }).click()
  await expect(options).toHaveCount(8)
  await expect(page.getByRole("button", { name: "Garrett Adelstein" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Patrik Antonius" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Nik Airball" })).toBeVisible()

  await tabs.getByRole("tab", { name: "Leaders" }).click()
  await expect(options).toHaveCount(8)
  await expect(page.getByRole("button", { name: "Lee Kuan Yew" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Lee Hsien Loong" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Lawrence Wong" })).toBeVisible()
  await expect(page.getByRole("button", { name: "K** J*** U*" })).toBeVisible()

  await tabs.getByRole("tab", { name: "Pokémon" }).click()
  await expect(options).toHaveCount(8)
  const slowpoke = page.getByRole("button", { name: "Slowpoke" })
  await slowpoke.click()
  await expect(slowpoke).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator(".avatar-selection-badge")).toContainText("Slowpoke")

  await page.getByLabel("Display name").fill("SlowHero")
  await page.getByRole("button", { name: "Save profile" }).click()
  await expect(page.getByText("Profile saved.")).toBeVisible()

  const headerAvatar = page.locator("header .profile-link .avatar")
  await expect(headerAvatar).toHaveAttribute("data-avatar", "slowpoke")
  await expect(headerAvatar.locator("svg.avatar-art")).toBeVisible()

  await page.reload()
  await expect(headerAvatar).toHaveAttribute("data-avatar", "slowpoke")
  await expect(page.locator(".avatar-selection-badge")).toContainText("Slowpoke")

  // Ensure the profile sidebar panels never overlap the site footer on desktop.
  await page.setViewportSize({ width: 1280, height: 820 })
  const [gridBox, footerBox] = await Promise.all([
    page.locator(".profile-grid").boundingBox(),
    page.locator(".site-footer").boundingBox(),
  ])
  expect(gridBox!.y + gridBox!.height).toBeLessThanOrEqual(footerBox!.y + 1)

  // Verify the saved preset avatar renders in a created room's player list.
  await page.getByRole("link", { name: "Lobby" }).click()
  await page.getByRole("button", { name: "Create room" }).click()
  await page.getByLabel("Room name").fill("Royal Deck Table")
  await page.getByRole("button", { name: "Create room" }).last().click()
  await expect(page.locator(".players-list .avatar[data-avatar='slowpoke'] svg.avatar-art")).toBeVisible()

  // Verify legacy monogram selection continues to work.
  await page.getByRole("link", { name: "Profile" }).click()
  await tabs.getByRole("tab", { name: "Monograms" }).click()
  await expect(options).toHaveCount(6)
  await page.getByRole("button", { name: "Gold" }).click()
  await page.getByRole("button", { name: "Save profile" }).click()
  await expect(page.getByText("Profile saved.")).toBeVisible()
  await expect(headerAvatar).toHaveAttribute("data-avatar", "gold")
})
