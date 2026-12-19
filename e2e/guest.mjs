import { APP, bowl, check, finish, launch, open, ready, setUpMatch, shot, SIDES } from './helpers.mjs'

/** A guest plays a whole match on a phone, through a tie and a super over, then signs in and imports it. */
const browser = await launch()
const { page, context } = await open(browser)
const text = () => page.locator('body').innerText()
try {
  await page.goto(APP)
  await page.getByRole('link', { name: 'Start a match' }).waitFor()
  await shot(page, 'home-empty', true)
  await setUpMatch(page, SIDES, { overs: 2, capture: (n) => shot(page, n, true) })
  await shot(page, 'score-start')
  for (const b of [1, 4, 0, 'W', 2, 'wide']) await bowl(page, b)
  await ready(page)
  await shot(page, 'score-play')
  // Undo across a ball, then play it again.
  const before = await text()
  await bowl(page, 6)
  await page.getByRole('button', { name: /^Undo/ }).click()
  await page.waitForTimeout(700)
  check(/8\s*\/1/.test(await text()) && before.includes('Vikram Nair'), 'undo goes back to 8/1')
  for (const b of [1, 4, 0, 6, 1, 0, 0]) await bowl(page, b) // 20/1
  for (const b of [6, 4, 0, 1, 1, 0]) await bowl(page, b) // 12
  await ready(page)
  await shot(page, 'score-chase')
  for (const b of [4, 0, 'W', 2, 0, 2]) await bowl(page, b) // 20: level
  await page.getByRole('heading', { name: /^Super over:/ }).waitFor()
  check(true, 'a tie leads to a super over')
  await shot(page, 'super-over')
  for (const b of [6, 1, 0, 0, 0, 0]) await bowl(page, b) // 7
  for (const b of [4, 4]) await bowl(page, b)
  check(!(await ready(page)), 'the chase ends the match')
  await shot(page, 'score-done')
  await page.getByRole('link', { name: 'See the scorecard' }).click()
  await page.getByRole('tab', { name: 'Scorecard' }).waitFor()
  console.log((await text()).slice(0, 300).replaceAll('\n', ' | '))
  await page.getByRole('button', { name: /^HK|KITES 20/ }).first().click()
  await shot(page, 'centre-scorecard', true)
  for (const t of ['Ball by ball', 'Charts', 'Info']) {
    await page.getByRole('tab', { name: t }).click()
    await shot(page, `centre-${t.split(' ')[0].toLowerCase()}`, true)
  }
  await page.getByRole('button', { name: 'More options' }).click()
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /CSV/ }).click()])
  check(csv.suggestedFilename().endsWith('.csv'), `CSV saved as ${csv.suggestedFilename()}`)
  await page.getByRole('button', { name: 'More options' }).click()
  const [png] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /picture/ }).click()])
  await png.saveAs('e2e-results/picture.png')
  check(true, 'picture saved')
  await page.getByRole('button', { name: 'Share live score' }).click()
  await shot(page, 'share-guest')
  await page.keyboard.press('Escape')
  for (const p of ['matches', 'teams', 'players', 'tournaments']) {
    await page.goto(`${APP}/${p}`)
    await shot(page, `list-${p}`)
  }
  await page.getByRole('button', { name: 'Create tournament' }).click()
  await page.getByRole('dialog').getByLabel(/name/i).first().fill('Monsoon Cup')
  await page.getByRole('dialog').getByRole('button', { name: /Create/ }).click()
  await page.waitForURL(/tournaments\/.+/)
  await page.getByRole('button', { name: 'Choose teams' }).first().click()
  for (const s of SIDES) await page.getByRole('dialog').getByRole('checkbox', { name: s.name }).first().click()
  await page.getByRole('button', { name: 'Save 2 teams' }).click()
  await page.getByRole('cell', { name: /Hilltop Rovers/ }).waitFor()
  await shot(page, 'tournament', true)

  // The same browser signs in: move its data into the account.
  const data = await context.storageState({ indexedDB: true })
  await context.close()
  const user = { userId: crypto.randomUUID(), username: 'asha', email: 'asha@example.com' }
  const signed = await open(browser, { user, storageState: data })
  const p2 = signed.page
  await p2.goto(APP)
  await p2.getByRole('link', { name: 'Review' }).click()
  await p2.getByRole('button', { name: 'Import to my account' }).waitFor()
  await shot(p2, 'import')
  await p2.getByRole('button', { name: 'Import to my account' }).click()
  await p2.getByRole('heading', { name: 'All in your account' }).waitFor()
  await shot(p2, 'import-done')
  await p2.getByRole('link', { name: 'See my matches' }).click()
  await p2.getByRole('link', { name: /Hilltop Rovers/ }).first().click()
  await p2.getByRole('tab', { name: 'Scorecard' }).waitFor()
  const after = await p2.locator('body').innerText()
  check(/super over/i.test(after) && after.includes('Hilltop Rovers'), 'the imported match has the same result on the server')
  await p2.goto(`${APP}/players`)
  await p2.getByRole('link', { name: /Arjun Menon/ }).click()
  await shot(p2, 'player', true)
} catch (e) {
  for (const c of browser.contexts()) for (const p of c.pages()) await shot(p, 'guest-failed')
  console.log(String(e))
  check(false, 'script finished')
} finally {
  await browser.close()
  finish()
}
