import { createServer, request as ask } from "node:http"
import type { AddressInfo } from "node:net"
import { expect, test, type Page } from "@playwright/test"

/** The app with a gap in its answer right after `<body>`, as a slow line has one. */
async function slowLine(origin: string) {
  const to = new URL(origin)
  const server = createServer((req, res) => {
    const headers = { ...req.headers, "accept-encoding": "identity" }
    const up = ask(
      {
        host: to.hostname,
        port: to.port,
        path: req.url,
        method: req.method,
        headers,
      },
      (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers)
        if (!String(answer.headers["content-type"]).includes("text/html"))
          return void answer.pipe(res)
        const parts: Buffer[] = []
        answer.on("data", (part: Buffer) => parts.push(part))
        answer.on("end", () => {
          const page = Buffer.concat(parts)
          const at = page.indexOf(">", page.indexOf("<body")) + 1
          res.write(page.subarray(0, at))
          setTimeout(() => res.end(page.subarray(at)), 400)
        })
      }
    )
    up.on("error", () => res.destroy())
    req.pipe(up)
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () => server.close(),
  }
}

/** The page's own colour in every frame that was really painted: how many were light. */
async function lightFrames(page: Page, url: string) {
  const cdp = await page.context().newCDPSession(page)
  const frames: string[] = []
  cdp.on("Page.screencastFrame", (frame) => {
    frames.push(frame.data)
    void cdp
      .send("Page.screencastFrameAck", { sessionId: frame.sessionId })
      .catch(() => {})
  })
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 })
  await page.goto(url)
  await page.waitForTimeout(700)
  await cdp.send("Page.stopScreencast")
  expect(frames.length).toBeGreaterThan(1)
  return page.evaluate(async (all) => {
    let light = 0
    for (const data of all) {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext("2d")!
      context.drawImage(image, 0, 0)
      const [red] = context.getImageData(
        Math.floor(image.width * 0.6),
        Math.floor(image.height * 0.95),
        1,
        1
      ).data
      if (red > 128) light++
    }
    return light
  }, frames)
}

test.use({ colorScheme: "dark" })

for (const [title, chosen] of [
  ["a first visit on a dark device never paints a light frame", false],
  ["a stored Dark never paints a light frame", true],
] as const)
  test(title, async ({ page, baseURL }) => {
    const line = await slowLine(baseURL!)
    try {
      if (chosen)
        await page
          .context()
          .addCookies([{ name: "ashy_mode", value: "dark", url: line.url }])
      expect(await lightFrames(page, `${line.url}/demo/items`)).toBe(0)
    } finally {
      line.close()
    }
  })
