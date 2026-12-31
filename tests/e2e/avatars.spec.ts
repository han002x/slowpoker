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
  await expect(page.getByRole("button", { name: "Kim" })).toBeVisible()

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

  // Verify responsive Profile layout across desktop, short laptop, tablet, and mobile viewports.
  for (const [width, height] of [[1280, 800], [1280, 680], [768, 1024], [375, 812]] as const) {
    await page.setViewportSize({ width, height })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    const [layoutBox, idBox, footerBox] = await Promise.all([
      page.locator(".profile-layout").boundingBox(),
      page.locator(".profile-id-panel").boundingBox(),
      page.locator(".site-footer").boundingBox(),
    ])
    expect(idBox!.height).toBeGreaterThan(100)
    expect(layoutBox!.y + layoutBox!.height).toBeLessThanOrEqual(footerBox!.y + 1)
  }
  // On mobile, Save profile sits below the avatar picker and all 5 category tabs fit cleanly.
  const [pickerBox, saveBox] = await Promise.all([
    page.locator(".avatar-picker").boundingBox(),
    page.getByRole("button", { name: "Save profile" }).boundingBox(),
  ])
  expect(saveBox!.y).toBeGreaterThanOrEqual(pickerBox!.y + pickerBox!.height - 1)
  await page.setViewportSize({ width: 1280, height: 800 })

  // Verify the saved preset avatar renders in a created room's player list.
  await page.getByRole("link", { name: "Lobby" }).click()
  await page.getByRole("button", { name: "Create room" }).click()
  await page.getByLabel("Room name").fill("Royal Deck Table")
  await page.getByRole("button", { name: "Create room" }).last().click()
  await expect(page.locator(".players-list .avatar[data-avatar='slowpoke'] svg.avatar-art")).toBeVisible()
  await expect(page.getByTestId("your-seat").getByRole("img", { name: "Active" })).toBeVisible()

  // Verify legacy monogram selection continues to work.
  await page.getByRole("link", { name: "Profile" }).click()
  await tabs.getByRole("tab", { name: "Monograms" }).click()
  await expect(options).toHaveCount(6)
  await page.getByRole("button", { name: "Gold" }).click()
  await page.getByRole("button", { name: "Save profile" }).click()
  await expect(page.getByText("Profile saved.")).toBeVisible()
  await expect(headerAvatar).toHaveAttribute("data-avatar", "gold")
})
