import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import { hold, worthShowing } from './loading.mjs'

const get = (port, path = '/', headers = {}) =>
  new Promise((resolve, reject) => {
    http
      .get(
        { host: '127.0.0.1', port, path, headers, agent: false },
        (response) => {
          let body = ''
          response.on('data', (chunk) => (body += chunk))
          response.on('end', () =>
            resolve({
              status: response.statusCode,
              headers: response.headers,
              body,
            })
          )
        }
      )
      .on('error', reject)
  })

const until = async (check) => {
  for (let attempt = 0; attempt < 50; attempt++) {
    const value = await check()
    if (value) return value
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('It never happened.')
}

test('the site and an error are worth showing, an empty loading screen is not', () => {
  assert.equal(worthShowing('<script>window.__NUXT__={}</script>'), true)
  assert.equal(worthShowing('<div id="nuxt_loading_screen"></div>'), false)
  assert.equal(
    worthShowing('<div id="nuxt_loading_screen"></div>{"hasErrors":true}'),
    true
  )
})

test('the port answers with the loading page, then with Nuxt', async () => {
  let ready = false
  const nuxt = http.createServer((request, response) => {
    response.writeHead(request.url === '/none' ? 404 : 200, { 'X-Nuxt': '1' })
    response.end(
      ready ? `window.__NUXT__ ${request.url}` : 'nuxt_loading_screen'
    )
  })
  nuxt.on('upgrade', (request, socket) => {
    socket.write('HTTP/1.1 101 Switching Protocols\r\n\r\n')
    socket.pipe(socket)
  })
  await new Promise((resolve) => nuxt.listen(0, '127.0.0.1', resolve))
  const front = await hold(0, '127.0.0.1')
  try {
    front.say('Starting Nuxt...')
    const waiting = await get(front.port, '/en/recipes')
    assert.equal(waiting.status, 200)
    assert.equal(waiting.headers['x-holding'], 'Starting%20Nuxt...')
    assert.match(waiting.body, /<p>Starting Nuxt\.\.\.<\/p>/)

    front.watch(nuxt.address().port)
    ready = true
    const live = await until(async () => {
      const answer = await get(front.port, '/en/recipes')
      return answer.headers['x-nuxt'] && answer
    })
    assert.equal(live.body, 'window.__NUXT__ /en/recipes')
    assert.equal((await get(front.port, '/none')).status, 404)

    const echoed = await new Promise((resolve, reject) => {
      const socket = net.connect(front.port, '127.0.0.1', () =>
        socket.write(
          'GET /_loading HTTP/1.1\r\nHost: a\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n'
        )
      )
      let seen = ''
      socket.on('data', (chunk) => {
        seen += chunk
        if (/101[^]*\r\n\r\n$/.test(seen)) socket.write('ping')
        if (seen.endsWith('ping')) {
          socket.destroy()
          resolve(seen)
        }
      })
      socket.on('error', reject)
    })
    assert.match(echoed, /^HTTP\/1\.1 101/)
  } finally {
    front.close()
    nuxt.close()
  }
})

test('the loading page asks this server, and never Nuxt', async () => {
  let rendered = 0
  const nuxt = http.createServer((request, response) => {
    rendered++
    response.end('window.__NUXT__')
  })
  await new Promise((resolve) => nuxt.listen(0, '127.0.0.1', resolve))
  const front = await hold(0, '127.0.0.1')
  const question = () => get(front.port, '/', { 'X-Holding': 'ask' })
  try {
    front.say('Starting Nuxt...')
    const waiting = await question()
    assert.equal(waiting.status, 204)
    assert.equal(waiting.headers['x-holding'], 'Starting%20Nuxt...')

    front.watch(nuxt.address().port)
    await until(async () => !(await question()).headers['x-holding'])
    for (let time = 0; time < 5; time++) {
      assert.equal((await question()).status, 204)
    }
    // Once, by the server that waits for it.
    assert.equal(rendered, 1)
  } finally {
    front.close()
    nuxt.close()
  }
})

test('a request Nuxt never answers does not keep the loading page up', async () => {
  let first
  const nuxt = http.createServer((request, response) => {
    if (first) response.end('window.__NUXT__')
    else first = request
  })
  await new Promise((resolve) => nuxt.listen(0, '127.0.0.1', resolve))
  const front = await hold(0, '127.0.0.1', { patience: 300 })
  try {
    front.watch(nuxt.address().port)
    const live = await until(async () => {
      const answer = await get(front.port)
      return !answer.headers['x-holding'] && answer
    })
    assert.equal(live.body, 'window.__NUXT__')
  } finally {
    front.close()
    first?.destroy()
    nuxt.close()
  }
})

test('an error Nuxt cannot render is named, until the site answers', async () => {
  let broken = true
  const nuxt = http.createServer((request, response) => {
    response.writeHead(broken ? 500 : 200)
    response.end(broken ? '<h1>TypeError</h1>' : 'window.__NUXT__')
  })
  await new Promise((resolve) => nuxt.listen(0, '127.0.0.1', resolve))
  const front = await hold(0, '127.0.0.1')
  try {
    front.watch(nuxt.address().port)
    const named = await until(async () => {
      const answer = await get(front.port)
      return answer.body.includes('an error (500)') && answer
    })
    assert.match(decodeURIComponent(named.headers['x-holding']), /terminal/)
    broken = false
    await until(async () => !(await get(front.port)).headers['x-holding'])
  } finally {
    front.close()
    nuxt.close()
  }
})

test('requests Nuxt never answers do not pile up', async () => {
  let open = 0
  let most = 0
  let asked = 0
  const nuxt = http.createServer((request, response) => {
    asked++
    most = Math.max(most, ++open)
    response.on('close', () => open--)
  })
  await new Promise((resolve) => nuxt.listen(0, '127.0.0.1', resolve))
  const front = await hold(0, '127.0.0.1', { patience: 0 })
  try {
    front.watch(nuxt.address().port)
    await until(() => asked > 5)
    // One given up on may still be closing as the next arrives.
    assert.ok(most <= 4, `${most} were open at once`)
  } finally {
    front.close()
    nuxt.close()
  }
})
