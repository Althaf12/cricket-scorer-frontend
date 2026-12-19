import { bowl, check, finish, launch, open, ready, setUpMatch, SIDES } from './helpers.mjs'

/** A built app (vite preview, address in APP_URL) has to open and keep scoring without any connection. */
const browser = await launch()
const { page, context } = await open(browser)
try {
  await setUpMatch(page, SIDES, { overs: 2 })
  for (const b of [1, 4]) await bowl(page, b)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await ready(page)
  await context.setOffline(true)
  await page.reload()
  await ready(page)
  check(/5\s*\/0/.test(await page.locator('body').innerText()), 'the match reopens offline at 5/0')
  await bowl(page, 2)
  await page.reload()
  await ready(page)
  check(/7\s*\/0/.test(await page.locator('body').innerText()), 'a ball scored offline is kept')
} catch (e) {
  check(false, String(e))
} finally {
  await browser.close()
  finish()
}
