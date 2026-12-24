/**
 * The page an online editor's preview shows until Nuxt has something to show.
 *
 * StackBlitz previews the first port a project opens. Without this the mock's
 * port comes first, and Nuxt's own loading screen never moves on there. This
 * server takes the site's port before anything else starts. It answers with a
 * loading page while the mock and Nuxt start, and passes every request to
 * Nuxt, on a port of its own, from then on.
 */
import { readFileSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'

const logo = readFileSync(new URL('../static/druxt.svg', import.meta.url))

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Starting Umami</title>
<style>
body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fff; color: #5e6b7a; font: 16px/1.5 system-ui, sans-serif; }
img { width: 220px; height: 166px; }
</style>
</head>
<body>
<img src="data:image/svg+xml;base64,${logo.toString('base64')}" alt="Druxt">
<p></p>
<script>
// Asks this server whether Nuxt is ready, then loads the page. Until then the
// answer carries the line to show.
setInterval(async () => {
  try {
    const response = await fetch(location.href, {
      cache: 'no-store',
      headers: { 'X-Holding': 'ask' },
    })
    const line = response.headers.get('x-holding')
    if (line === null) location.reload()
    else document.querySelector('p').textContent = decodeURIComponent(line)
  } catch (error) {
    // A failed request changes nothing: the page stays.
  }
}, 500)
</script>
</body>
</html>
`

/**
 * Whether a page from Nuxt is worth showing: the site itself, or Nuxt's
 * loading screen when it has an error to report.
 *
 * @param {string} html - The page Nuxt answered with.
 * @returns {boolean} True when the page has something to show.
 */
export const worthShowing = (html) =>
  html.includes('window.__NUXT__') ||
  (html.includes('nuxt_loading_screen') &&
    (html.includes('"hasErrors":true') || html.includes('"error":{')))

/**
 * Asks an address for its page.
 *
 * @param {object} options - Where to ask, as http.get takes it.
 * @param {(html: string, status: number) => void} answered - Takes the page.
 * @param {() => void} ended - Called once, however the request ends.
 * @returns {http.ClientRequest} The request, to give up on.
 */
const ask = (options, answered, ended) =>
  http
    .get({ ...options, agent: false }, (response) => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', (chunk) => (body += chunk))
      response.on('end', () => answered(body, response.statusCode))
      response.on('error', () => {})
    })
    .on('error', () => {})
    .on('close', ended)

/**
 * Serves the loading page on a port, for every path, until Nuxt has something
 * to show, and passes every request to Nuxt from then on.
 *
 * @param {number} port - The port the preview shows.
 * @param {string} [host] - The host to listen on. Every address by default.
 * @param {object} [options] - How to wait.
 * @param {number} [options.patience] - How long, in ms, a request to Nuxt may
 *   go unanswered before another goes out beside it. Nuxt can leave one made
 *   while it builds unanswered for good.
 * @returns {Promise<{ port: number, say: Function, watch: Function, close: Function }>}
 *   `say` sets the line under the logo, `watch` takes Nuxt's port and starts
 *   asking it for a page worth showing, and `close` gives the port back.
 */
export const hold = (port, host, { patience = 30000 } = {}) =>
  new Promise((resolve, reject) => {
    let line = 'Starting the mock Drupal...'
    // What Nuxt's last answer said is wrong, shown in the line's place.
    let trouble = ''
    let nuxt = null
    let live = false
    let timer
    const asking = new Set()
    const stopAsking = () => {
      clearInterval(timer)
      for (const request of asking) request.destroy()
    }
    const server = http.createServer((request, response) => {
      // The loading page's question is answered here. Passed on, each one
      // would have Nuxt render the page again, two a second, and in a browser
      // the first render takes longer than that: they pile up for good.
      if (request.headers['x-holding'] === 'ask') {
        response.writeHead(204, {
          'Cache-Control': 'no-store',
          ...(live ? {} : { 'X-Holding': encodeURIComponent(trouble || line) }),
        })
        response.end()
        return
      }
      if (!live) {
        response.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Holding': encodeURIComponent(trouble || line),
        })
        response.end(page.replace('<p></p>', `<p>${trouble || line}</p>`))
        return
      }
      const { method, url: path, headers } = request
      const upstream = http.request(
        { ...nuxt, method, path, headers },
        (answer) => {
          response.writeHead(answer.statusCode, answer.headers)
          answer.pipe(response)
          // An answer cut short ends here too, so the browser sees it fail.
          answer.on('error', () => response.destroy())
          answer.on('close', () => answer.complete || response.destroy())
        }
      )
      upstream.on('error', () => {
        if (!response.headersSent) response.writeHead(502)
        response.end()
      })
      response.on('close', () => upstream.destroy())
      request.pipe(upstream)
    })
    // A connection that changes protocol, as a WebSocket does, goes to Nuxt
    // byte for byte.
    server.on('upgrade', (request, socket, head) => {
      if (!live) {
        socket.destroy()
        return
      }
      const upstream = net.connect(nuxt, () => {
        const headers = []
        for (let at = 0; at < request.rawHeaders.length; at += 2) {
          headers.push(
            `${request.rawHeaders[at]}: ${request.rawHeaders[at + 1]}\r\n`
          )
        }
        upstream.write(
          `${request.method} ${request.url} HTTP/1.1\r\n${headers.join('')}\r\n`
        )
        upstream.write(head)
        upstream.pipe(socket).pipe(upstream)
      })
      upstream.on('error', () => socket.destroy())
      socket.on('error', () => upstream.destroy())
      socket.on('close', () => upstream.destroy())
    })
    const watch = (inner) => {
      nuxt = { host: '127.0.0.1', port: inner }
      let last = 0
      timer = setInterval(() => {
        // A page can take seconds to render, so a slow answer stays welcome
        // while the next request goes out.
        if (asking.size && Date.now() - last < patience) return
        last = Date.now()
        // The oldest is given up on, so they never pile up.
        if (asking.size >= 3) [...asking][0].destroy()
        const request = ask(
          { ...nuxt, path: '/' },
          (html, status) => {
            if (live) return
            // Nuxt's own page for an error it could not render has no mark to
            // know it by. The next answer may be the site, so it asks again.
            trouble =
              status >= 500
                ? `Nuxt answered with an error (${status}). The terminal says why.`
                : ''
            if (!worthShowing(html)) return
            live = true
            stopAsking()
          },
          () => asking.delete(request)
        )
        asking.add(request)
      }, 500)
    }
    server.once('error', reject)
    server.listen(port, host, () =>
      resolve({
        port: server.address().port,
        say: (text) => (line = text),
        watch,
        close: () => {
          stopAsking()
          server.close()
        },
      })
    )
  })
