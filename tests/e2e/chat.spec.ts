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

test("room chat follows two players from the waiting room to a hand and a mobile drawer with emoji, stickers and GIFs", async ({ browser, baseURL }) => {
  const host = await browser.newPage({ baseURL, viewport: { width: 1200, height: 800 } })
  const guest = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    await Promise.all([mockGiphy(host), mockGiphy(guest)])
    await host.goto("/")
    await host.getByRole("button", { name: "Create room" }).click()
    const create = host.getByRole("dialog")
    await create.getByLabel("Room name").fill("Friday Night")
    await create.getByRole("button", { name: "Create room" }).click()
    await guest.goto(await host.getByLabel("Invitation address").inputValue())
    await guest.getByRole("button", { name: "Join room" }).click()
    await expect(host.getByText("2 online")).toBeVisible()

    const tab = host.getByRole("button", { name: /^Chat/ })
    const trigger = guest.getByRole("button", { name: /^Chat/ })
    const drawer = guest.getByRole("dialog", { name: "Room chat" })
    const input = host.getByRole("textbox", { name: "Message room" })
    const reply = drawer.getByRole("textbox", { name: "Message room" })
    await tab.click()
    await input.fill("   ")
    await expect(host.getByRole("button", { name: "Send message" })).toBeDisabled()
    await input.fill("Ready to play? ")
    await host.getByRole("button", { name: "Emojis" }).click()
    await host.getByRole("button", { name: "👑" }).click()
    await input.press("Enter")
    await expect(trigger).toHaveAccessibleName(/1 unread/)
    await trigger.click()
    await expect(drawer).toBeInViewport({ ratio: 0.99 })
    await expect(drawer.getByText("Ready to play? 👑")).toBeVisible()

    await drawer.getByRole("button", { name: "Custom stickers" }).click()
    await guest.getByRole("dialog", { name: "Custom stickers" }).getByLabel("Caption").fill("Fish on!")
    await guest.getByRole("dialog", { name: "Custom stickers" }).getByRole("button", { name: "🐟" }).click()
    await guest.getByRole("dialog", { name: "Custom stickers" }).getByRole("button", { name: "mint" }).click()
    await guest.getByRole("dialog", { name: "Custom stickers" }).getByRole("button", { name: "Send sticker" }).click()
    await expect(host.getByRole("log")).toContainText("🐟Fish on!")

    await drawer.getByRole("button", { name: "GIPHY GIFs" }).click()
    const gifDialog = guest.getByRole("dialog", { name: "Send a GIF" })
    await gifDialog.getByLabel("Search or paste a GIPHY link").fill("good game")
    await gifDialog.getByRole("button", { name: "Good game!" }).click()
    await expect(host.getByRole("log").getByRole("img", { name: "GIPHY GIF" })).toBeVisible()

    await drawer.getByRole("button", { name: "Close chat" }).click()
    await expect(trigger).toHaveAccessibleName("Chat")

    await host.getByRole("button", { name: "Start game", exact: true }).click()
    await expect(host.getByRole("heading", { name: "Your turn" })).toBeVisible()
    await host.getByRole("button", { name: "History", exact: true }).click()
    await trigger.click()
    await reply.fill("Good luck!")
    await reply.press("Enter")
    await expect(tab).toHaveAccessibleName(/1 unread/)
    await tab.click()
    await expect(host.getByText("Good luck!")).toHaveCount(1)
    await expect(tab).toHaveAccessibleName("Chat")

    await host.getByRole("button", { name: "Call 0.5 BB" }).click()
    await reply.fill("Still typing")
    await drawer.getByRole("button", { name: /Back to table/ }).click()
    await expect(guest.getByRole("button", { name: "Check", exact: true })).toBeVisible()
    await guest.setViewportSize({ width: 320, height: 568 })
    await trigger.click()
    await expect(reply).toHaveValue("Still typing")
    await expect(reply).toBeInViewport({ ratio: 1 })
    await guest.setViewportSize({ width: 1200, height: 800 })
    await expect(guest.getByRole("complementary").getByRole("textbox")).toHaveValue("Still typing")
    await guest.setViewportSize({ width: 390, height: 844 })
    await expect(reply).toHaveValue("Still typing")
    await guest.keyboard.press("Escape")
    await expect(drawer).toBeHidden()

    await host.reload()
    await expect(tab).toHaveAccessibleName("Chat")
    await tab.click()
    await expect(host.getByRole("log").getByRole("article")).toHaveCount(4)
    await expect(host.getByText("Good luck!")).toBeVisible()
    await host.route("**/messages", (route) => route.fulfill({ status: 429, json: { error: "Try again later." } }), { times: 1 })
    await input.fill("Keep this draft")
    await input.press("Enter")
    await expect(host.getByRole("alert")).toHaveText("Try again later.")
    await expect(input).toHaveValue("Keep this draft")
  } finally {
    await Promise.all([host.close(), guest.close()])
  }
})
