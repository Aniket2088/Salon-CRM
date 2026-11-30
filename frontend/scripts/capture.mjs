/**
 * Drives a headless Chrome instance over the DevTools Protocol to capture
 * screenshots of the real application (no browser-automation dependency).
 *
 *   node scripts/capture.mjs
 *
 * Chrome must already be running with --remote-debugging-port=9222.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const CDP = 'http://127.0.0.1:9222'
const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173'
const OUT = path.resolve(process.cwd(), 'shots')
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForChrome() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${CDP}/json/version`)
      if (response.ok) return
    } catch {
      /* not ready yet */
    }
    await sleep(250)
  }
  throw new Error('Chrome DevTools endpoint never became reachable')
}

async function main() {
  await mkdir(OUT, { recursive: true })
  await waitForChrome()

  const list = await (await fetch(`${CDP}/json/list`)).json()
  let target = list.find((entry) => entry.type === 'page')
  if (!target) {
    target = await (
      await fetch(`${CDP}/json/new?about:blank`, { method: 'PUT' })
    ).json()
  }

  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.onopen = resolve
    socket.onerror = () => reject(new Error('Could not connect to the page websocket'))
  })

  let counter = 0
  const pending = new Map()
  const events = []

  socket.onmessage = (event) => {
    const message = JSON.parse(event.data)
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) reject(new Error(JSON.stringify(message.error)))
      else resolve(message.result)
      return
    }
    events.push(message)
  }

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++counter
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (result.exceptionDetails) {
      const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text
      throw new Error(`Page evaluation failed: ${detail}`)
    }
    return result.result?.value
  }

  const shot = async (name) => {
    const result = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(path.join(OUT, name), Buffer.from(result.data, 'base64'))
    console.log(`captured ${name}`)
  }

  const go = async (route, settle = 3200) => {
    await send('Page.navigate', { url: `${BASE}${route}` })
    await sleep(settle)
  }

  const clickText = async (text) => {
    const clicked = await evaluate(`(() => {
      const el = [...document.querySelectorAll('button, a')].find((node) =>
        (node.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase().includes(${JSON.stringify(
          text.toLowerCase(),
        )}),
      )
      if (!el) return false
      el.click()
      return true
    })()`)
    if (!clicked) console.log(`  ! could not find a control containing "${text}"`)
    return clicked
  }

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1600,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  })

  // 1. Login page
  await go('/login', 4200)
  await shot('01-login.png')
  console.log('  title:', await evaluate('document.title'))
  console.log(
    '  login form:',
    await evaluate(`Boolean(document.querySelector('#email') && document.querySelector('#password'))`),
  )

  // 2. Authenticate through the same-origin API, then open the calendar.
  const loginResult = await evaluate(`(async () => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@salonsuite.app', password: 'Admin@123' }),
    })
    if (!response.ok) return 'http-' + response.status
    const data = await response.json()
    localStorage.setItem('salonsuite.access-token', data.accessToken)
    return data.user.name
  })()`)
  console.log('  signed in as:', loginResult)

  await go('/appointments', 4800)
  await shot('02-appointments.png')
  console.log(
    '  staff columns:',
    await evaluate('document.querySelectorAll(".staff-head").length'),
  )
  console.log(
    '  appointment cards:',
    await evaluate('document.querySelectorAll(".appt").length'),
  )
  console.log(
    '  kpi values:',
    await evaluate(
      '[...document.querySelectorAll(".stat__value")].map((n) => n.textContent.trim()).join(" | ")',
    ),
  )

  // 3. Booking modal
  await clickText('New appointment')
  await sleep(1300)
  await evaluate(`[...document.querySelectorAll('.pick-row')].slice(0, 2).forEach((row) => row.click())`)
  await sleep(500)
  await shot('03-booking.png')
  console.log(
    '  services in picker:',
    await evaluate('document.querySelectorAll(".pick-row").length'),
  )
  console.log(
    '  summary payable:',
    await evaluate('document.querySelector(".summary__payable b")?.textContent?.trim()'),
  )
  await evaluate(`document.querySelector('.modal [aria-label="Close"]')?.click()`)
  await sleep(500)

  // 4. Appointment drawer
  await evaluate(`document.querySelector('.appt')?.click()`)
  await sleep(1100)
  await shot('04-appointment.png')
  console.log(
    '  drawer client:',
    await evaluate('document.querySelector(".drawer .serif")?.textContent?.trim()'),
  )
  await evaluate(`document.querySelector('.drawer [aria-label="Close"]')?.click()`)
  await sleep(500)

  // 5. Schedule settings
  await clickText('Weekly offs & holidays')
  await sleep(1200)
  await shot('05-schedule.png')
  console.log(
    '  staff rows in settings:',
    await evaluate('document.querySelectorAll(".settings-row").length'),
  )
  await clickText('Team & transfers')
  await sleep(800)
  await shot('05b-transfers.png')
  await evaluate(`document.querySelector('.modal [aria-label="Close"]')?.click()`)
  await sleep(400)

  // 6. Branch switch menu
  await evaluate(`document.querySelector('.branch-switch__btn')?.click()`)
  await sleep(600)
  await shot('06-branch-switch.png')

  // 7. Print register
  await evaluate('document.body.click()')
  await send('Emulation.setEmulatedMedia', { media: 'print' })
  await sleep(700)
  await shot('07-print-register.png')
  await send('Emulation.setEmulatedMedia', { media: 'screen' })

  const problems = events
    .filter(
      (event) =>
        event.method === 'Runtime.exceptionThrown' ||
        (event.method === 'Log.entryAdded' && event.params?.entry?.level === 'error') ||
        (event.method === 'Runtime.consoleAPICalled' && event.params?.type === 'error'),
    )
    .map((event) => {
      if (event.method === 'Runtime.exceptionThrown') {
        return event.params?.exceptionDetails?.exception?.description ?? 'exception'
      }
      if (event.method === 'Log.entryAdded') return event.params?.entry?.text
      return (event.params?.args ?? []).map((arg) => arg.value ?? arg.description).join(' ')
    })

  if (problems.length) {
    console.log('\nPAGE ERRORS:')
    for (const problem of problems.slice(0, 20)) console.log(' -', String(problem).slice(0, 400))
  } else {
    console.log('\nNo console errors or uncaught exceptions detected.')
  }

  socket.close()
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
