import { APP, bowl, check, finish, launch, open, shot } from './helpers.mjs'

/**
 * Quick matches: team names only, players made up. A guest on a phone in the dark theme, then a signed-in scorer
 * on a desktop in the light theme against the test backend (mvn spring-boot:test-run) with a viewer on the live link.
 */
const button = (page, name) => page.getByRole('button', { name, exact: true })
const seen = (page, re, what) => page.locator('body').getByText(re).first().waitFor().then(() => check(true, what), () => check(false, what))

async function setUp(page, prefix) {
  await page.goto(`${APP}/matches/quick`)
  await page.getByLabel('First team').fill(`${prefix} Kites`)
  await page.getByLabel('Second team').fill(`${prefix} Rovers`)
  await page.getByLabel('Overs per side').fill('1')
  await page.getByLabel('Players per side').fill('3')
  await shot(page, `quick-setup-${prefix}`)
  await button(page, 'Start scoring').click()
  await page.waitForURL(/\/score$/)
}

/** Starts an innings when the console asks, then plays the balls. */
async function play(page, balls) {
  for (const ball of balls) {
    const start = button(page, 'Start innings')
    await start.or(button(page, 'Dot ball')).or(page.getByRole('link', { name: 'See the scorecard' })).first().waitFor()
    if (await start.isVisible()) await start.click()
    await bowl(page, ball)
  }
}

async function undo(page) {
  await button(page, 'Undo').click()
  const confirm = page.getByRole('dialog').getByRole('button', { name: /Undo/ })
  if (await confirm.isVisible().catch(() => false)) await confirm.click()
  await page.waitForTimeout(200)
}

/** 1 4 W, undo the wicket, then W wide 6 0 1: 13/1. The chase: 6 6 2 wins by 2 wickets. */
async function wholeMatch(page, prefix, ends) {
  await play(page, [1, 4, 'W'])
  await seen(page, /5\s*\/\s*1/, `${prefix}: the wicket counts`)
  await undo(page)
  await seen(page, /5\s*\/\s*0/, `${prefix}: undo takes the wicket back`)
  await play(page, ['W', 'wide', 6, 0, 1])
  await shot(page, `quick-innings-break-${prefix}`)
  await play(page, [6, 6, 2])
  await page.getByRole('link', { name: 'See the scorecard' }).click()
  await seen(page, /won by 2 wickets/i, `${prefix}: the chase wins by 2 wickets`)
  await seen(page, /Quick match/, `${prefix}: the match page says it is a quick match`)
  await page.getByRole('tab', { name: 'Scorecard' }).click()
  await page.getByRole('button', { name: /13\/1/ }).click()
  await seen(page, /Fall of wickets/, `${prefix}: the scorecard shows the fall of wickets`)
  const card = await page.locator('main').innerText()
  check(!/Player \d/.test(card), `${prefix}: the scorecard shows no made-up names`)
  check(/13\/1/.test(card) && /Extras/.test(card), `${prefix}: the scorecard has the total and extras`)
  await shot(page, `quick-scorecard-${prefix}`, true)
  await page.getByRole('tab', { name: 'Ball by ball' }).click()
  const commentary = await page.locator('main').innerText()
  check(!/Player \d/.test(commentary), `${prefix}: ball by ball shows no made-up names`)
  await shot(page, `quick-commentary-${prefix}`, true)
  await ends?.()
}

/** Each half gets its own browser, as in the other scripts: several sessions in one headless Chrome crashed now and then. */
async function guestHalf() {
  const browser = await launch()
  try {
    const guest = await open(browser, { colorScheme: 'dark' })
    await setUp(guest.page, 'Guest')
    await wholeMatch(guest.page, 'guest')
    await guest.page.goto(`${APP}/matches`)
    await seen(guest.page, /^Quick$/, 'guest: the match list marks the quick match')
    await shot(guest.page, 'quick-list-guest')
  } finally {
    await browser.close()
  }
}

async function signedInHalf() {
  const browser = await launch()
  try {
    const user = { userId: crypto.randomUUID(), username: 'asha', email: 'asha@example.com' }
    const desk = await open(browser, { user, colorScheme: 'light', viewport: { width: 1440, height: 900 } })
    await setUp(desk.page, 'Desk')
    await play(desk.page, [1])
    await desk.page.getByRole('button', { name: 'Share live score' }).click()
    await desk.page.getByRole('dialog').getByRole('button', { name: /Create|Share|link/i }).first().click()
    const link = await desk.page.getByRole('dialog').locator('input').first().inputValue()
    await desk.page.keyboard.press('Escape')
    await undo(desk.page)
    const viewer = await open(browser, { colorScheme: 'dark' })
    await viewer.page.goto(link)
    await seen(viewer.page, /Desk Kites/, 'the viewer sees the quick match')
    await wholeMatch(desk.page, 'signed-in', async () => {
      await viewer.page.waitForTimeout(1500)
      await seen(viewer.page, /won by 2 wickets/i, 'the viewer sees the result')
      check(!/Player \d/.test(await viewer.page.locator('body').innerText()), 'the viewer sees no made-up names')
      await shot(viewer.page, 'quick-live-viewer', true)
    })
  } finally {
    await browser.close()
  }
}

for (const half of [guestHalf, signedInHalf]) {
  try {
    await half()
  } catch (e) {
    check(false, `${half.name} finished (${e.message.split('\n')[0]})`)
  }
}
finish()
