/**
 * `yarn dev`: the Nuxt dev server, against Drupal when one is named and
 * against the Umami mock when none is.
 *
 * DRUXT_BASE_URL names a Drupal, as BASE_URL does. With neither, this starts
 * decoupled-drupal-mock's Umami preset on a free port, waits for it to
 * answer, starts Nuxt against it and stops it when Nuxt stops. Arguments go
 * to Nuxt: `yarn dev --port 3001`.
 */
import { spawn } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { hold } from './loading.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// The mock's preset, the recorded answers served over it and what this
// site's Drupal adds. The stock preset records released modules only: the
// overlay records the language routing patches Druxt needs, so /es resolves.
const PRESET = 'umami'
const OVERLAY = 'mock/language-routing-patches.json.gz'
const EXTENSION = 'mock/extension.mjs'
// The mock listens on this machine alone. The browser never calls it: every
// Drupal request goes through the site's own origin.
const MOCK_HOST = '127.0.0.1'
const MOCK_PORT = 3005

/**
 * The Drupal the environment names, if any.
 *
 * @param {Record<string, string | undefined>} env - The environment.
 * @returns {string} DRUXT_BASE_URL, else BASE_URL, else nothing.
 */
export const drupalOf = (env) =>
  [env.DRUXT_BASE_URL, env.BASE_URL]
    .map((value) => String(value || '').trim())
    .find(Boolean) || ''

/**
 * What to start: Nuxt alone against a named Drupal, or the mock first.
 *
 * @param {Record<string, string | undefined>} [env] - The environment.
 * @returns {{ mock: false, env: Record<string, string> } | { mock: true, port: number }}
 *   For a Drupal, the variable nuxt.config.js reads it from. For the mock,
 *   the first port to try: DRUXT_MOCK_PORT, or the mock's own.
 */
export const plan = (env = process.env) => {
  const drupal = drupalOf(env)
  if (drupal) return { mock: false, env: { BASE_URL: drupal } }
  const port = Number(env.DRUXT_MOCK_PORT)
  return {
    mock: true,
    port: Number.isInteger(port) && port > 0 ? port : MOCK_PORT,
  }
}

/**
 * What the site needs to run on the mock: Drupal's paths proxied through its
 * own origin, files asked for on that origin too, and the parts Drupal alone
 * can serve left out.
 *
 * @param {string} url - The mock's address.
 * @returns {Record<string, string>} Variables for Nuxt's environment.
 */
export const mockEnv = (url) => ({
  BASE_URL: url,
  API_PROXY: '1',
  PUBLIC_BASE_URL: '',
  DRUXT_MOCK: '1',
  // The consumer mock/extension.mjs answers for, whatever a .env names.
  OAUTH_CLIENT_ID: 'umami_druxt',
})

/**
 * The mock's arguments.
 *
 * @param {number} port - The port to listen on.
 * @returns {string[]} The arguments.
 */
export const mockArgs = (port) => [
  'serve',
  PRESET,
  '--port',
  String(port),
  '--host',
  MOCK_HOST,
  '--quiet',
  '--overlay',
  OVERLAY,
  '--extension',
  EXTENSION,
]

/**
 * Nuxt's arguments: its dev command, unless another command is asked for.
 *
 * @param {string[]} argv - The arguments after the script's name.
 * @returns {string[]} The arguments.
 */
export const nuxtArgs = (argv) =>
  argv.length && !argv[0].startsWith('-') ? argv : ['dev', ...argv]

/**
 * How to start a package's command.
 *
 * The command's own file is run with this Node, so the process started is
 * the command itself and stopping it stops the server. Through `npx` the
 * process started is npm, which does not pass a signal on, and the server
 * outlives this script with its port still taken. A WebContainer keeps
 * `npx`, as does a package whose command cannot be found.
 *
 * @param {string} name - The package, whose command has the same name.
 * @param {string[]} args - The command's arguments.
 * @param {object} [where] - Where to look.
 * @param {string} [where.root] - The directory whose node_modules has it.
 * @param {boolean} [where.webcontainer] - Whether this is a WebContainer.
 * @returns {[string, string[]]} The program to run, and its arguments.
 */
export const command = (
  name,
  args,
  { root = ROOT, webcontainer = Boolean(process.versions.webcontainer) } = {}
) => {
  if (!webcontainer) {
    try {
      const home = resolve(root, 'node_modules', name)
      const { bin } = JSON.parse(
        readFileSync(resolve(home, 'package.json'), 'utf8')
      )
      const file = typeof bin === 'string' ? bin : (bin || {})[name]
      if (file) return [process.execPath, [resolve(home, file), ...args]]
    } catch (error) {
      // Not installed where expected: npx looks further.
    }
  }
  return ['npx', [name, ...args]]
}

/**
 * Whether a port on this machine is free, by listening on it for a moment.
 *
 * @param {number} port - The port.
 * @returns {Promise<boolean>} True when nothing holds it.
 */
const isFree = (port) =>
  new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen(port, MOCK_HOST, () => server.close(() => resolve(true)))
  })

/**
 * The first free port from a starting point.
 *
 * @param {number} first - The port to try first.
 * @param {object} [options] - How to look.
 * @param {number} [options.tries] - How many ports to try.
 * @param {Function} [options.probe] - Says whether a port is free.
 * @returns {Promise<number>} The port.
 * @throws When every port tried is taken.
 */
export const freePort = async (first, { tries = 20, probe = isFree } = {}) => {
  for (let port = first; port < first + tries; port++) {
    if (await probe(port)) return port
  }
  throw new Error(
    `No free port for the mock from ${first} to ${first + tries - 1}.`
  )
}

/**
 * The status a GET answers with. Node 16 has no fetch.
 *
 * @param {string} url - The address.
 * @returns {Promise<number>} The status, or 0 when nothing answers.
 */
const statusOf = (url) =>
  new Promise((resolve) => {
    const request = http.get(url, { timeout: 2000 }, (response) => {
      response.resume()
      resolve(response.statusCode)
    })
    request.on('timeout', () => request.destroy())
    request.on('error', () => resolve(0))
  })

/**
 * Waits for the mock to answer. Druxt reads Drupal's schemas as Nuxt starts.
 *
 * @param {string} url - The address to ask.
 * @param {object} [options] - How to wait.
 * @param {number} [options.attempts] - How many times to ask.
 * @param {number} [options.wait] - Milliseconds between attempts.
 * @param {Function} [options.get] - Answers an address's status.
 * @returns {Promise<void>} Resolves once it answers.
 * @throws When it never does.
 */
export const ready = async (
  url,
  { attempts = 120, wait = 500, get = statusOf } = {}
) => {
  for (let attempt = 0; attempt < attempts; attempt++) {
    if ((await get(url)) === 200) return
    await new Promise((resolve) => setTimeout(resolve, wait))
  }
  throw new Error(`The mock did not answer at ${url}.`)
}

/** The exit code a shell reports for a process a signal ended. */
const SIGNALS = { SIGHUP: 129, SIGINT: 130, SIGTERM: 143 }

/**
 * Keeps the processes together: when one exits, or this process is told to
 * stop, the others are stopped and this process exits.
 *
 * @param {object} [host] - The process to act for.
 * @param {NodeJS.Process} [host.process] - Receives the signals and exits.
 * @returns {{ add: Function, stop: Function }} `add` takes a process into
 *   the group and returns it, and `stop` ends the group with an exit code.
 */
export const together = ({ process: host = process } = {}) => {
  const children = []
  const end = () => {
    for (const child of children) child.kill()
  }
  // The first reason to stop decides the exit code. Stopping ends the
  // others by signal, and their exits must not change it.
  let stopping = false
  const stop = (code) => {
    if (stopping) return
    stopping = true
    end()
    host.exit(code == null ? 0 : code)
  }
  for (const [signal, code] of Object.entries(SIGNALS)) {
    host.on(signal, () => stop(code))
  }
  // However this process ends, an error included.
  host.on('exit', end)
  return {
    add: (child) => {
      children.push(child)
      // One that a signal ended, before anything asked it to stop, failed.
      child.on('exit', (code, signal) =>
        stop(code == null ? (signal ? 1 : 0) : code)
      )
      return child
    },
    stop,
  }
}

/**
 * Starts a program with this process's terminal.
 *
 * @param {string} program - The program.
 * @param {string[]} args - Its arguments.
 * @param {Record<string, string>} [env] - Variables to add to the environment.
 * @returns {import('node:child_process').ChildProcess} The process.
 */
const run = (program, args, env = {}) =>
  spawn(program, args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  })

/**
 * Starts Nuxt, with the mock before it when no Drupal is named.
 *
 * @param {string[]} argv - Nuxt's arguments.
 * @param {object} [parts] - The pieces it works with, which a test replaces.
 */
export const main = async (argv, parts = {}) => {
  const use = {
    env: process.env,
    webcontainer: Boolean(process.versions.webcontainer),
    hold,
    log: (message) => process.stdout.write(`${message}\n`),
    command,
    freePort,
    ready,
    run,
    together,
    ...parts,
  }
  const asked = plan(use.env)
  const group = use.together()
  let env = asked.env
  let args = nuxtArgs(argv)
  // Only an online editor needs the loading page, and it starts Nuxt with no
  // arguments. Elsewhere Nuxt keeps the port, and its own loading screen.
  const front = use.webcontainer && !argv.length ? await use.hold(3000) : null
  if (asked.mock) {
    const port = await use.freePort(asked.port)
    const url = `http://${MOCK_HOST}:${port}`
    use.log(`No Drupal is named: starting the Umami mock on ${url}`)
    group.add(use.run(...use.command('decoupled-drupal-mock', mockArgs(port))))
    await use.ready(`${url}/jsonapi`)
    env = mockEnv(url)
  }
  if (front) {
    const inner = await use.freePort(3001)
    args = [...args, '--port', String(inner), '--hostname', MOCK_HOST]
    front.say('Starting Nuxt...')
    front.watch(inner)
  }
  group.add(use.run(...use.command('nuxt', args), env))
  return group
}

// Run as a script, not imported by a test.
const entry = process.argv[1] ? realpathSync(process.argv[1]) : ''
if (entry === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`${error.message}\n`)
    // Exiting stops whatever was started: `together` listens for it.
    process.exit(1)
  })
}
