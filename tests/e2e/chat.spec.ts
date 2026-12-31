import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"

async function mockGiphy(page: Page) {
  await page.route("https://media*.giphy.com/**", (route) => route.fulfill({
    contentType: "image/gif", body: Buffer.from("R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=", "base64"),
  }))
  await page.route("https://api.giphy.com/**", (route) => {
    const url = new URL(route.request().url())
    const query = url.searchParams.get("q")
    const data = query === "good game" && url.pathname === "/v1/gifs/search" && url.searchParams.get("rating") === "pg"
      ? [{ id: "abc123", title: "Good game!", images: { fixed_width: { url: "https://media2.giphy.com/media/abc123/200w.gif" } } }]
      : []
    return route.fulfill({ json: { data } })
  })
}

test("room chat syncs text, emoji, custom stickers and GIFs before and during play", async ({ browser, page: host, baseURL }) => {
  const mobile = await browser.newContext({ baseURL, viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })
  const guest = await mobile.newPage()
  try {
    await Promise.all([mockGiphy(host), mockGiphy(guest)])
    await host.goto("/")
    await host.getByRole("button", { name: "Create room" }).click()
    const dialog = host.getByRole("dialog")
    await dialog.getByLabel("Room name").fill("Chat table")
    await dialog.getByRole("button", { name: "Create room" }).click()
    await guest.goto(await host.getByLabel("Invitation address").inputValue())
    await guest.getByRole("button", { name: "Join room" }).click()
    const chat = (page: Page) => page.getByRole("button", { name: /^Chat/ })
    const log = (page: Page) => page.getByRole("log", { name: "Messages" })
    await chat(host).click()
    const input = host.getByRole("textbox", { name: "Message" })
    await input.fill("Hello ")
    await host.getByRole("button", { name: "Emojis" }).click()
    await host.getByRole("button", { name: "👑" }).click()
    await host.route("**/api/rooms/*/messages", (route) => route.fulfill({
      status: 429, json: { error: "Try again soon." },
    }), { times: 1 })
    await input.press("Enter")
    await expect(host.getByRole("alert")).toContainText("Try again soon.")
    await expect(input).toHaveValue("Hello 👑")
    await input.press("Enter")
    await expect(chat(guest).getByLabel("New messages")).toBeVisible()
    await guest.route("**/messages?after=0", (route) => route.abort(), { times: 1 })
    await chat(guest).click()
    await guest.getByRole("button", { name: "Retry chat" }).click()
    await expect(log(guest)).toContainText("Hello 👑")
    await guest.getByRole("button", { name: "Custom stickers" }).click()
    await guest.getByLabel("Caption").fill("Fish on!")
    await guest.getByRole("button", { name: "🐟" }).click()
    await guest.getByRole("button", { name: "mint" }).click()
    await guest.getByRole("button", { name: "Send sticker" }).click()
    await expect(log(host)).toContainText("🐟Fish on!")
    await host.getByRole("button", { name: "Start game", exact: true }).click()
    await expect(host.getByRole("heading", { name: "Your turn" })).toBeVisible()
    await host.getByRole("button", { name: "Custom stickers" }).click()
    await host.getByRole("group", { name: "Recent room stickers" }).getByRole("button").click()
    await expect(log(guest).getByText("Fish on!")).toHaveCount(2)
    await guest.getByRole("button", { name: "GIPHY GIFs" }).click()
    const link = guest.getByRole("dialog").getByRole("textbox")
    await link.fill("https://example.org/gifs/cat-xyz")
    await expect(guest.getByRole("alert")).toContainText("Use a GIF page")
    await link.fill("https://giphy.com/gifs/cat-xyz123")
    await guest.getByRole("button", { name: "Send GIF" }).click()
    await expect(log(host).getByAltText("GIPHY GIF")).toHaveAttribute("src", "https://media.giphy.com/media/xyz123/giphy.gif")
    if (!process.env.E2E_BASE_URL) {
      await host.getByRole("button", { name: "GIPHY GIFs" }).click()
      await expect(dialog).toContainText("No GIFs found")
      await dialog.getByRole("textbox").fill("good game")
      await dialog.getByRole("button", { name: "Good game!" }).click()
      await expect(log(guest).getByAltText("GIPHY GIF")).toHaveCount(2)
    }
    await expect(host.getByRole("button", { name: "Fold", exact: true })).toBeInViewport({ ratio: 1 })
    await expect(guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).resolves.toBe(true)
    await guest.reload()
    await chat(guest).click()
    await expect(log(guest)).toContainText("Hello 👑")
    await expect(log(guest).getByText("Fish on!")).toHaveCount(2)
  } finally {
    await mobile.close()
  }
})
