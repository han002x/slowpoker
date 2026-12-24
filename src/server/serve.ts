import { handleRequest } from "./runtime"

Bun.serve({ port: 3001, hostname: "0.0.0.0", fetch: handleRequest })
