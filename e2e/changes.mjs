import { bowl, check, finish, launch, open, pick, ready, setUpMatch, shot, SIDES } from './helpers.mjs'

/**
 * Changing one or both batters, and the overs, during an innings. Signed in, against the test backend
 * (mvn spring-boot:test-run), so that every step is also accepted by the server.
 */
const browser = await launch()
const user = { userId: crypto.randomUUID(), username: 'asha', email: 'asha@example.com' }
const { page } = await open(browser, { user, deviceScaleFactor: 2 })
const text = async () => (await page.waitForTimeout(700), page.locator('main').innerText())
const sheet = page.getByRole('dialog')
const press = (name) => sheet.getByRole('button', { name, exact: true }).click()
const more = async (item) => {
  await page.getByRole('button', { name: 'More', exact: true }).click()
  await sheet.getByText(item, { exact: true }).waitFor()
}
const closed = () => sheet.waitFor({ state: 'hidden' })
const phone = { width: 390, height: 844 }
const desktop = { width: 1280, height: 800 }
/** The same screen on a phone and on a computer. */
const both = async (name) => {
  for (const [size, viewport] of [['web', desktop], ['phone', phone]]) {
    await page.setViewportSize(viewport)
    await shot(page, `${name}-${size}`)
  }
}
try {
  await setUpMatch(page, SIDES, { overs: 5 })
  const facing = page.getByRole('combobox', { name: 'Facing the first ball' })
  const other = page.getByRole('combobox', { name: 'At the other end' })
  const openers = async () => `${await facing.innerText()}, ${await other.innerText()}`
  await facing.click()
  await page.waitForTimeout(400)
  await both('openers-1-list')
  await page.getByRole('option', { name: 'Dev Pillai' }).click()
  check((await openers()) === 'Dev Pillai, Arjun Menon', 'picking the other opener to face swaps the two')
  await page.waitForTimeout(400)
  await both('openers-2-swapped')
  await pick(page, 'At the other end', 'Dev Pillai')
  check((await openers()) === 'Arjun Menon, Dev Pillai', 'and the same from the other field')
  for (const b of [1, 4, 2]) await bowl(page, b)
  await ready(page)

  await more('Change batters')
  await both('batters-1-more')
  await sheet.getByText('Change batters', { exact: true }).click()
  await sheet.getByRole('group', { name: 'Who goes off' }).waitFor()
  await both('batters-2-open')
  await press(/^Sameer Khan/)
  check(await sheet.getByRole('button', { name: 'Change batter', exact: true }).isEnabled(), 'one batter can be changed')
  await press(/^Ravi Shetty/)
  await both('batters-3-picked')
  await press('Change both batters')
  await closed()
  let now = await text()
  check(now.includes('Sameer Khan') && now.includes('Ravi Shetty') && !now.includes('Dev Pillai\n'), 'both new batters are in')
  check(/7\s*\/0/.test(now) && now.includes('0.3'), 'without a wicket or a ball')
  await both('batters-4-done')

  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  now = await text()
  check(now.includes('Arjun Menon') && now.includes('Dev Pillai') && !now.includes('Sameer Khan'), 'one undo brings both back')

  await more('Change batters')
  await sheet.getByText('Change batters', { exact: true }).click()
  await press(/^Sameer Khan/)
  await press(/^Ravi Shetty/)
  await press('Change both batters')
  await closed()
  await page.getByRole('button', { name: 'Wicket', exact: true }).click()
  await press('Bowled')
  await press('Record wicket')
  await closed()
  await page.getByRole('heading', { name: 'Who comes in?' }).waitFor()
  await page.waitForTimeout(1300)
  await both('batters-5-come-back')
  await page.getByRole('button', { name: /^Arjun Menon/ }).click()
  await page.getByRole('button', { name: 'Dot ball' }).waitFor()
  check((await text()).includes('Arjun Menon'), 'someone who went off comes back after a wicket')

  await more('Change overs')
  await sheet.getByText('Change overs', { exact: true }).click()
  await sheet.getByRole('group', { name: 'Overs each' }).waitFor()
  for (let i = 0; i < 2; i++) await press('Fewer: Overs each')
  await both('overs-1-fewer')
  await press('Change to 3 overs each')
  await closed()
  check((await text()).includes('/ 3 ov'), 'the board shows the new overs')
  await page.waitForTimeout(4500)
  await both('overs-2-done')
  await page.getByText('Saved', { exact: true }).waitFor()
  await page.reload()
  await page.getByRole('button', { name: 'Dot ball' }).waitFor()
  now = await text()
  check(now.includes('/ 3 ov') && now.includes('Arjun Menon'), 'the server has all of it')

  // Cut to the over just finished: the innings ends, and can still be made longer.
  for (const b of [0, 0]) await bowl(page, b)
  await ready(page)
  await more('Change overs')
  await sheet.getByText('Change overs', { exact: true }).click()
  for (let i = 0; i < 2; i++) await press('Fewer: Overs each')
  check(await sheet.getByRole('button', { name: 'Fewer: Overs each' }).isDisabled(), 'no fewer than were bowled')
  await press('Change to 1 over and end the innings')
  await page.getByRole('heading', { name: 'Hilltop Rovers to bat' }).waitFor()
  await closed()
  await more('Change overs')
  await sheet.getByText('Change overs', { exact: true }).click()
  await press('More: Overs each')
  await press('Change to 2 overs each')
  await closed()
  check(await ready(page), 'more overs reopen the innings')
  for (const b of [0, 0, 0, 0, 0, 0]) await bowl(page, b)
  await page.getByRole('heading', { name: 'Hilltop Rovers to bat' }).waitFor()
  await bowl(page, 1)
  now = await text()
  check(now.includes('/ 2 ov') && /Need 7 runs from 11 balls/.test(now), 'the second innings has the same overs')
  await more('Change batters')
  check(!(await sheet.getByText('Change overs', { exact: true }).count()), 'and they can no longer be changed')
  await page.keyboard.press('Escape')
  await closed()
  await page.getByText('Saved', { exact: true }).waitFor()

  await page.goto(page.url().replace(/\/score$/, ''))
  await page.getByRole('heading', { name: /Rovers|Kites/ }).first().waitFor()
  await page.waitForTimeout(800)
  await shot(page, 'batters-6-match', true)

  // A narrow phone.
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goBack()
  await ready(page)
  await more('Change batters')
  await sheet.getByText('Change batters', { exact: true }).click()
  await press(/^Kiran Das/)
  await shot(page, 'batters-narrow')
  const wide = await page.evaluate(() => [...document.querySelectorAll('[role=dialog] *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length)
  check(!wide, 'the sheet fits a narrow phone')
} catch (e) {
  await shot(page, 'changes-failed')
  check(false, String(e))
} finally {
  await browser.close()
  finish()
}
