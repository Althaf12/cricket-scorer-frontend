import { createHmac } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

/** Drives the app in the installed Chrome. Screenshots go to e2e-results/. */

export const APP = process.env.APP_URL ?? 'http://localhost:5178'
export const SHOTS = 'e2e-results'
mkdirSync(SHOTS, { recursive: true })

export const launch = () => chromium.launch({ channel: 'chrome', headless: !process.env.HEADED })

export const problems = []

/** A browser of its own. Sign-in is played by the test; the cookie is a real token for the test backend's known secret. */
export async function open(browser, { user = null, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, ...options })
  const reply = (status, body = {}) => (route) =>
    route.fulfill({ status, json: body, headers: { 'Access-Control-Allow-Origin': APP, 'Access-Control-Allow-Credentials': 'true' } })
  await context.route('http://localhost:8080/api/auth/**', reply(user ? 200 : 401, user ?? {}))
  if (!user) await context.route('http://localhost:8080/api/auth/me', reply(403))
  // API_URL points the tests at a backend on another port, so a running one is left alone.
  if (process.env.API_URL) {
    await context.route('http://localhost:8083/**', (r) => r.continue({ url: r.request().url().replace('http://localhost:8083', process.env.API_URL) }))
  }
  if (user) await context.addCookies([{ name: 'access_token', value: token(user), domain: 'localhost', path: '/', httpOnly: true }])
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  page.on('pageerror', (e) => problems.push(`page error at ${page.url()}: ${e.stack}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET|ERR_FAILED/.test(m.text())) problems.push(`console at ${page.url()}: ${m.text()}`)
  })
  return { context, page }
}

function token(user) {
  const part = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.userId, type: 'access', username: user.username, email: user.email, iat: now, exp: now + 3600 })}`
  return `${body}.${createHmac('sha256', 'test-only-secret-that-is-long-enough-for-hmac-signing!!').update(body).digest('base64url')}`
}

export const shot = (page, name, fullPage = false) => page.waitForTimeout(450).then(() => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage }))

export function check(ok, what) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) problems.push(`check failed: ${what}`)
}

const button = (page, name) => page.getByRole('button', { name, exact: true })

export async function pick(page, label, option) {
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option }).first().click()
}

/** Creates two sides and a match through the screens, up to the scoring page. */
export async function setUpMatch(page, sides, { overs, capture, lastManStands }) {
  await page.goto(`${APP}/matches/new`)
  const perSide = sides[0].players.length
  for (const [n, side] of sides.entries()) {
    await pick(page, n ? 'Second team' : 'First team', 'Create a team')
    const sheet = page.getByRole('dialog')
    await sheet.getByLabel('Team name').fill(side.name)
    await sheet.getByLabel('Short name').fill(side.short)
    await sheet.getByRole('button', { name: 'Create team' }).click()
    await sheet.waitFor({ state: 'hidden' })
  }
  await button(page, 'Custom').click()
  await page.getByLabel('Overs each').fill(String(overs))
  await page.getByLabel('Players per side').fill(String(perSide))
  if (lastManStands) await page.getByRole('switch', { name: /Last batter plays on alone/ }).or(page.getByRole('checkbox', { name: /Last batter plays on alone/ })).click()
  await capture?.('setup-match')
  await button(page, 'Next').click()
  for (const [n, side] of sides.entries()) {
    if (n) await page.getByRole('tab', { name: side.name }).click()
    await button(page, 'Add others').click()
    const sheet = page.getByRole('dialog')
    for (const player of side.players) {
      await sheet.getByLabel('Find or add a player').fill(player)
      await sheet.getByRole('button', { name: /as a new player/ }).click()
      await sheet.getByRole('checkbox', { name: player }).waitFor()
    }
    await sheet.getByRole('button', { name: `Add ${perSide}` }).click()
    await sheet.waitFor({ state: 'hidden' })
  }
  await capture?.('setup-sides')
  await button(page, 'Next').click()
  await button(page, sides[0].name).click()
  await button(page, 'Bat').click()
  await capture?.('setup-toss')
  await button(page, 'Start match').click()
  await page.waitForURL(/\/score$/)
}

/** Answers whatever the console asks until it is ready for a ball. False when the match is over. */
export async function ready(page) {
  for (;;) {
    const state = page.getByRole('heading', { name: /Who bowls next|Who comes in|to bat$|^Super over:|See the scorecard/ }).or(page.getByRole('button', { name: 'Dot ball' })).or(page.getByRole('link', { name: 'See the scorecard' }))
    await state.first().waitFor()
    if (await page.getByRole('link', { name: 'See the scorecard' }).isVisible()) return false
    if (await button(page, 'Play').isVisible()) {
      const bowler = page.getByRole('combobox', { name: /^Bowling for/ })
      await bowler.click()
      await page.getByRole('option').last().click()
      await button(page, 'Play').click()
      await button(page, 'Play').waitFor({ state: 'hidden' })
    } else if (await page.getByRole('heading', { name: 'Who bowls next?' }).isVisible()) {
      await page.locator('main [role=button]:not([aria-disabled=true]), [role=button].MuiListItemButton-root:not(.Mui-disabled)').first().click()
      await page.getByRole('heading', { name: 'Who bowls next?' }).waitFor({ state: 'hidden' })
    } else if (await page.getByRole('heading', { name: 'Who comes in?' }).isVisible()) {
      await page.locator('.MuiListItemButton-root').first().click()
      await page.getByRole('heading', { name: 'Who comes in?' }).waitFor({ state: 'hidden' })
    } else if (await button(page, 'Dot ball').isVisible()) return true
    await page.waitForTimeout(40)
  }
}

/** Plays one ball: a run count, "4", "6", "W" for bowled, or "wide". */
export async function bowl(page, ball) {
  if (!(await ready(page))) return false
  if (ball === 'W') {
    await button(page, 'Wicket').click()
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('button', { name: 'Bowled', exact: true }).click()
    await sheet.locator('button.MuiButton-contained').last().click()
    await sheet.waitFor({ state: 'hidden' })
  } else if (ball === 'wide') {
    await button(page, 'Wide').click()
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('group').getByRole('button').first().click()
    await sheet.waitFor({ state: 'hidden' })
  } else await button(page, { 0: 'Dot ball', 4: 'Four', 6: 'Six' }[ball] ?? String(ball)).click()
  await page.waitForTimeout(60)
  return true
}

export const SIDES = [
  { name: 'Harbour Kites', short: 'KITES', players: ['Arjun Menon', 'Dev Pillai', 'Sameer Khan', 'Ravi Shetty', 'Joel Fernandes'] },
  { name: 'Hilltop Rovers', short: 'ROVERS', players: ['Nikhil Rao', 'Imran Sheikh', 'Kiran Das', 'Tom Mathew', 'Vikram Nair'] },
]

export function finish() {
  for (const p of new Set(problems)) console.log('\n' + p)
  console.log(problems.length ? `\n${problems.length} problems` : '\nAll good')
  process.exitCode = problems.length ? 1 : 0
}
