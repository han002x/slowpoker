import { expect, test } from "@playwright/test"

test("a saved ID restores a played hand, tables and profile in a different browser", async ({ page, context, browser, baseURL }) => {
  const other = await browser.newContext({ baseURL, viewport: { width: 375, height: 667 } })
  try {
    await page.goto("/profile")
    const idField = page.getByLabel("Player ID", { exact: true })
    await expect(idField).toHaveValue(/^[0-9A-F]{8}$/)
    const id = await idField.inputValue()
    const destination = await other.newPage()
    await destination.goto("/")
    const current = destination.getByLabel("Player ID", { exact: true })
    await expect(current).toHaveValue(/^[0-9A-F]{8}$/)
    const previous = await current.inputValue()
    const sibling = await other.newPage()
    await sibling.goto("/")
    await expect(sibling.getByLabel("Player ID", { exact: true })).toHaveValue(previous)

    const room = await (await context.request.post("/api/rooms", { data: {
      name: "Saved table", capacity: 2, startingChips: 1000, smallBlind: 5, bigBlind: 10,
    } })).json()
    await other.request.post("/api/rooms/join", { data: { code: room.code } })
    const { gameId } = await (await context.request.post(`/api/rooms/${room.id}/start`)).json()
    const fold = await context.request.post(`/api/games/${gameId}/actions`, { data: {
      id: crypto.randomUUID(), version: 0, action: { type: "fold" },
    } })
    expect(fold.ok()).toBe(true)

    await page.getByRole("button", { name: "Save ID" }).click()
    await page.getByRole("button", { name: "Create recovery code" }).click()
    const code = await page.getByLabel("Recovery code", { exact: true }).inputValue()
    expect(code.startsWith(`${id}-`)).toBe(true)
    await page.getByRole("button", { name: "Done" }).click()

    await destination.getByRole("button", { name: "Replace ID" }).click()
    const dialog = destination.getByRole("dialog")
    await dialog.getByLabel("Recovery code").fill(id)
    await dialog.getByRole("button", { name: "Replace ID" }).click()
    await expect(dialog.getByRole("alert")).toContainText("full private recovery code")
    await expect(current).toHaveValue(previous)
    await dialog.getByLabel("Recovery code").fill(code)
    await dialog.getByRole("button", { name: "Replace ID" }).click()
    await expect(destination).toHaveURL(/\/profile$/)
    await expect(current).toHaveValue(id)
    await expect(sibling.getByLabel("Player ID", { exact: true })).toHaveValue(id)
    await expect(sibling.getByText("Saved table")).toBeVisible()
    await destination.reload()
    await expect(current).toHaveValue(id)
    const result = destination.getByRole("row").filter({ hasText: "Saved table" })
    await expect(result.getByRole("cell").nth(1)).toHaveText("1")
    await expect(result.getByRole("cell").nth(2)).toHaveText("0")
  } finally {
    await other.close()
  }
})
