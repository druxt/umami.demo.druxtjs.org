import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  command,
  drupalOf,
  freePort,
  main,
  mockArgs,
  mockEnv,
  nuxtArgs,
  plan,
  ready,
  together,
} from './dev.mjs'

test('DRUXT_BASE_URL names the Drupal, ahead of BASE_URL', () => {
  assert.equal(
    drupalOf({ DRUXT_BASE_URL: 'https://a.example', BASE_URL: 'https://b' }),
    'https://a.example'
  )
  assert.equal(drupalOf({ BASE_URL: 'https://b.example' }), 'https://b.example')
  assert.equal(
    drupalOf({ DRUXT_BASE_URL: ' https://a.example ' }),
    'https://a.example'
  )
})

test('an empty or missing variable names no Drupal', () => {
  assert.equal(drupalOf({}), '')
  assert.equal(drupalOf({ DRUXT_BASE_URL: '', BASE_URL: '  ' }), '')
})

test('a named Drupal starts Nuxt alone, with the variable its config reads', () => {
  assert.deepEqual(plan({ DRUXT_BASE_URL: 'https://a.example' }), {
    mock: false,
    env: { BASE_URL: 'https://a.example' },
  })
})

test('no Drupal starts the mock, from its own port or the one asked for', () => {
  assert.deepEqual(plan({}), { mock: true, port: 3005 })
  assert.deepEqual(plan({ DRUXT_MOCK_PORT: '4100' }), {
    mock: true,
    port: 4100,
  })
  assert.deepEqual(plan({ DRUXT_MOCK_PORT: 'soon' }), {
    mock: true,
    port: 3005,
  })
})

test('on the mock the site proxies Drupal through its own origin', () => {
  assert.deepEqual(mockEnv('http://127.0.0.1:3005'), {
    BASE_URL: 'http://127.0.0.1:3005',
    API_PROXY: '1',
    PUBLIC_BASE_URL: '',
    DRUXT_MOCK: '1',
    OAUTH_CLIENT_ID: 'umami_druxt',
  })
})

test('the mock serves the Umami preset with the overlay and the extension', () => {
  const args = mockArgs(4100)
  assert.deepEqual(args.slice(0, 6), [
    'serve',
    'umami',
    '--port',
    '4100',
    '--host',
    '127.0.0.1',
  ])
  assert.equal(
    args[args.indexOf('--overlay') + 1],
    'mock/language-routing-patches.json.gz'
  )
  assert.equal(args[args.indexOf('--extension') + 1], 'mock/extension.mjs')
})

test('Nuxt gets its dev command unless another is asked for', () => {
  assert.deepEqual(nuxtArgs([]), ['dev'])
  assert.deepEqual(nuxtArgs(['--port', '3001']), ['dev', '--port', '3001'])
  assert.deepEqual(nuxtArgs(['build']), ['build'])
})

test("a package's command runs as its own file, and through npx otherwise", () => {
  const root = mkdtempSync(join(tmpdir(), 'dev-test-'))
  try {
    const home = join(root, 'node_modules', 'tool')
    mkdirSync(home, { recursive: true })
    writeFileSync(
      join(home, 'package.json'),
      JSON.stringify({ bin: { tool: 'bin/tool.js' } })
    )
    const found = { root, webcontainer: false }
    assert.deepEqual(command('tool', ['go'], found), [
      process.execPath,
      [join(home, 'bin/tool.js'), 'go'],
    ])
    assert.deepEqual(command('absent', ['go'], found), [
      'npx',
      ['absent', 'go'],
    ])
    assert.deepEqual(command('tool', ['go'], { root, webcontainer: true }), [
      'npx',
      ['tool', 'go'],
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the mock takes the first free port', async () => {
  const taken = new Set([3005, 3006])
  const probe = (port) => Promise.resolve(!taken.has(port))
  assert.equal(await freePort(3005, { probe }), 3007)
  assert.equal(await freePort(4100, { probe }), 4100)
  await assert.rejects(
    freePort(3005, { tries: 2, probe }),
    /No free port for the mock from 3005 to 3006/
  )
})

test('ready waits for the mock to answer, and gives up when it never does', async () => {
  const answers = [0, 503, 200]
  const asked = []
  const get = (url) => {
    asked.push(url)
    return Promise.resolve(answers.shift())
  }
  await ready('http://127.0.0.1:3005/jsonapi', { wait: 0, get })
  assert.equal(asked.length, 3)
  await assert.rejects(
    ready('http://127.0.0.1:3005/jsonapi', {
      attempts: 2,
      wait: 0,
      get: () => Promise.resolve(0),
    }),
    /The mock did not answer/
  )
})

/** A process to act for, which records its exit instead of exiting. */
const fakeHost = () => {
  const host = new EventEmitter()
  host.exits = []
  host.exit = (code) => host.exits.push(code)
  return host
}

/** A child process that records being stopped. */
const fakeChild = () => {
  const child = new EventEmitter()
  child.killed = 0
  child.kill = () => child.killed++
  return child
}

test('when one process exits the others stop, with its exit code', () => {
  const host = fakeHost()
  const group = together({ process: host })
  const mock = group.add(fakeChild())
  const nuxt = group.add(fakeChild())
  nuxt.emit('exit', 3, null)
  assert.equal(mock.killed, 1)
  assert.deepEqual(host.exits, [3])
  // Stopping ends the mock by signal, which must not change the code.
  mock.emit('exit', null, 'SIGTERM')
  assert.deepEqual(host.exits, [3])
})

test('a signal stops every process, with the code a shell reports', () => {
  const host = fakeHost()
  const group = together({ process: host })
  const mock = group.add(fakeChild())
  const nuxt = group.add(fakeChild())
  host.emit('SIGINT')
  assert.equal(mock.killed, 1)
  assert.equal(nuxt.killed, 1)
  assert.deepEqual(host.exits, [130])
})

test('a process a signal ended before anything stopped it failed', () => {
  const host = fakeHost()
  const group = together({ process: host })
  group.add(fakeChild()).emit('exit', null, 'SIGKILL')
  assert.deepEqual(host.exits, [1])
})

/** The parts main works with, recording what it starts. */
const recording = (env) => {
  const started = []
  const waited = []
  return {
    started,
    waited,
    parts: {
      env,
      log: () => {},
      command: (name, args) => [name, args],
      freePort: (first) => Promise.resolve(first + 1),
      ready: (url) => {
        // Nuxt is not started until the mock answers.
        waited.push({ url, started: started.length })
        return Promise.resolve()
      },
      run: (program, args, extra) => {
        started.push({ program, args, env: extra })
        return fakeChild()
      },
      together: () => ({ add: (child) => child, stop: () => {} }),
    },
  }
}

test('with a Drupal named, Nuxt starts against it and no mock starts', async () => {
  const { started, waited, parts } = recording({
    DRUXT_BASE_URL: 'https://a.example',
  })
  await main(['--port', '3001'], parts)
  assert.deepEqual(started, [
    {
      program: 'nuxt',
      args: ['dev', '--port', '3001'],
      env: { BASE_URL: 'https://a.example' },
    },
  ])
  assert.deepEqual(waited, [])
})

test('with none named, the mock starts first and Nuxt runs against it', async () => {
  const { started, waited, parts } = recording({ DRUXT_MOCK_PORT: '4100' })
  await main([], parts)
  assert.equal(started.length, 2)
  assert.equal(started[0].program, 'decoupled-drupal-mock')
  assert.equal(started[0].args[started[0].args.indexOf('--port') + 1], '4101')
  assert.deepEqual(waited, [
    { url: 'http://127.0.0.1:4101/jsonapi', started: 1 },
  ])
  assert.deepEqual(started[1], {
    program: 'nuxt',
    args: ['dev'],
    env: mockEnv('http://127.0.0.1:4101'),
  })
})

test('an online editor gets the loading page on the port, before the mock', async () => {
  const { started, parts } = recording({})
  const front = []
  await main([], {
    ...parts,
    webcontainer: true,
    hold: (port) => {
      front.push(['hold', port, started.length])
      return Promise.resolve({
        say: (line) => front.push(['say', line]),
        watch: (inner) => front.push(['watch', inner]),
      })
    },
  })
  assert.deepEqual(front, [
    ['hold', 3000, 0],
    ['say', 'Starting Nuxt...'],
    ['watch', 3002],
  ])
  assert.deepEqual(started[1].args, [
    'dev',
    '--port',
    '3002',
    '--hostname',
    '127.0.0.1',
  ])
})
