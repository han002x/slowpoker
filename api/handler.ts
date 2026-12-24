import { handleRequest } from "../src/server/runtime"

export default {
  fetch(request: Request) {
    const url = new URL(request.url)
    const route = url.searchParams.get("__route")
    if (url.pathname === "/api/handler" && route !== null) {
      url.pathname = `/api/${route}`
      url.searchParams.delete("__route")
      return handleRequest(new Request(url, request))
    }
    return handleRequest(request)
  },
}
