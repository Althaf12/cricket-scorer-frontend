import { APP, bowl, check, finish, launch, open, ready, setUpMatch, shot, SIDES } from './helpers.mjs'

/**
 * A signed-in scorer on a tablet and a viewer on the public link, against the test backend
 * (mvn spring-boot:test-run). Includes losing the signal mid-over and a second device taking over.
 */
const browser = await launch()
const user = { userId: crypto.randomUUID(), username: 'asha', email: 'asha@example.com' }
const tablet = await open(browser, { user, viewport: { width: 1024, height: 768 } })
const { page } = tablet
const score = (p, re, what) => p.locator('main, body').getByText(re).first().waitFor().then(() => check(true, what), () => check(false, what))
try {
  await setUpMatch(page, SIDES, { overs: 5 })
  for (const b of [1, 4]) await bowl(page, b)
  await page.getByRole('button', { name: 'Share live score' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Create|Share|link/i }).first().click()
  const link = await page.getByRole('dialog').locator('input').first().inputValue()
  await shot(page, 'share')
  await page.keyboard.press('Escape')

  const phone = await open(browser, { colorScheme: 'light' })
  const viewer = phone.page
  await viewer.goto(link)
  await score(viewer, /Arjun Menon/, 'the viewer sees the match without signing in')
  await bowl(page, 6)
  await score(viewer, /FOUR|SIX/, 'the six reaches the viewer live')
  await shot(viewer, 'live-phone')
  // The server's answer arrives while SIX is showing, and must not keep it there.
  await page.waitForTimeout(2000)
  for (const [who, p] of [['scorer', page], ['viewer', viewer]]) check(!(await p.getByText('SIX', { exact: true }).count()), `SIX goes away for the ${who}`)
  await viewer.getByRole('button', { name: /light|theme/i }).first().click()
  await shot(viewer, 'live-light', true)

  // Signal drops mid-over.
  await tablet.context.setOffline(true)
  for (const b of [1, 1]) await bowl(page, b)
  await shot(page, 'offline')
  const offline = await page.locator('body').innerText()
  console.log(offline.split('\n').slice(0, 6).join(' | '))
  await tablet.context.setOffline(false)
  await score(page, /^Saved$|All saved|Up to date/i, 'the queued balls are sent once back online')
  await ready(page)
  await bowl(page, 'W')
  await ready(page)
  await viewer.waitForTimeout(1200)
  const seen = await viewer.locator('body').innerText()
  check(/13\s*\/1/.test(seen), 'the viewer ends on 13/1')
  await shot(page, 'score-tablet')

  // A second device of the same person.
  const other = await open(browser, { user, viewport: { width: 1440, height: 900 } })
  const id = new URL(page.url()).pathname.split('/')[2]
  await other.page.goto(`${APP}/matches/${id}/score`)
  await other.page.getByRole('button', { name: 'Score on this device' }).click()
  await bowl(other.page, 2)
  await shot(other.page, 'score-desktop')
  await page.getByRole('button', { name: /^(Dot ball|1)$/ }).first().click({ timeout: 3000 }).catch(() => {})
  await page.getByRole('heading', { name: 'Two versions of this match' }).waitFor().then(() => check(true, 'the first device stops and asks'), () => check(false, 'the first device stops and asks'))
  await shot(page, 'taken-over')
  await other.page.goto(APP)
  await shot(other.page, 'home-desktop')
  await other.page.goto(`${APP}/matches/${id}`)
  await other.page.getByRole('tab', { name: 'Charts' }).click()
  await other.page.locator('svg[role=img]').first().hover()
  await shot(other.page, 'charts-desktop', true)

  // Nothing may stick out sideways, at any size or theme.
  const pages = ['', 'matches', 'matches/new', `matches/${id}`, `matches/${id}/score`, 'teams', 'players', 'tournaments', 'nothing-here']
  for (const [width, height] of [[320, 640], [768, 1024], [1440, 900]]) {
    await other.page.setViewportSize({ width, height })
    for (const path of pages) {
      await other.page.goto(`${APP}/${path}`)
      await other.page.waitForTimeout(500)
      const wide = await other.page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.MuiTabs-root, .MuiTableContainer-root, svg')).slice(0, 2).map((e) => e.outerHTML.slice(0, 160)))
      if (wide.length) check(false, `/${path} fits at ${width}: ${wide[0]}`)
    }
  }
  check(true, 'layouts checked at three sizes')
  await other.page.evaluate(() => localStorage.setItem('mui-mode', 'light'))
  await other.page.goto(`${APP}/matches/${id}/score`)
  await shot(other.page, 'score-light')
  await other.page.setViewportSize({ width: 390, height: 844 })
  await other.page.goto(`${APP}/matches/${id}`)
  await shot(other.page, 'match-light')

  // Somebody else must not reach it.
  const stranger = await open(browser, { user: { userId: crypto.randomUUID(), username: 'x', email: 'x@example.com' } })
  await stranger.page.goto(`${APP}/matches/${id}`)
  await stranger.page.waitForTimeout(1500)
  check(!(await stranger.page.locator('body').innerText()).includes('Arjun'), 'another account cannot see the match')
  await shot(stranger.page, 'stranger')
} catch (e) {
  for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await shot(p, `live-failed-${i}`)
  console.log(String(e))
  check(false, 'script finished')
} finally {
  await browser.close()
  finish()
}
