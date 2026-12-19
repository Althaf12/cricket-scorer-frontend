import { APP, check, finish, launch, open } from './helpers.mjs'

/** Coming back after the 15-minute access cookie has expired must renew the session, not show a guest. */
const browser = await launch()
const user = { userId: crypto.randomUUID(), username: 'asha', email: 'asha@example.com' }
const { page, context } = await open(browser, { user, viewport: { width: 1280, height: 800 } })
let renewed = false
const headers = { 'Access-Control-Allow-Origin': APP, 'Access-Control-Allow-Credentials': 'true' }
await context.route('**/api/auth/me', (r) => r.fulfill(renewed ? { status: 200, json: user, headers } : { status: 403, headers }))
await context.route('**/api/auth/refresh', (r) => ((renewed = true), r.fulfill({ status: 200, json: {}, headers })))
await context.route('http://localhost:8083/**', (r) => r.fulfill({ status: 200, json: [], headers }))
await page.goto(APP)
await page.getByText('asha').first().waitFor().then(() => check(true, 'an expired session is renewed'), () => check(false, 'an expired session is renewed'))
await browser.close()
finish()
