import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium, devices } = require('playwright')
const base = process.env.DEBRIEF_URL ?? 'http://localhost:4803'
const screenshots = process.env.DEBRIEF_SCREENSHOTS
if (screenshots) await mkdir(screenshots, { recursive: true })

let loaded = 0
let exceptions = 0

async function imageIn(view, id) {
  const image = view.locator("img:visible, canvas:visible").first()
  await image.waitFor({ state: 'visible' })
  const deadline = Date.now() + 5000
  while (true) {
    const ready = await image.evaluate((element) => {
      if (element instanceof HTMLImageElement) return element.complete && element.naturalWidth > 0
      const { width, height } = element
      return element.getContext('2d').getImageData(width / 2, height / 2, 1, 1).data[3] === 255
    })
    if (ready) break
    assert.ok(Date.now() < deadline, `Image did not load for ${id}`)
    await new Promise((resolve) => setTimeout(resolve, 40))
  }
  loaded++
}

const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const all = 'All 40 reports'

async function homeRows(scope) {
  const rows = scope.locator('.home-row, .home-good')
  for (let i = 0; i < await rows.count(); i++) {
    const row = rows.nth(i)
    const label = await row.innerText()
    await row.click()
    const detail = scope.locator('.cv')
    await imageIn(detail, label)
    const back = button(detail, 'Back')
    if (await back.isVisible()) await back.click()
  }
}

async function allRows(scope, takeScreenshot, checkHeader = false) {
  const rows = scope.locator('.all-row')
  assert.equal(await rows.count(), 40)
  await takeScreenshot?.('reports')
  for (const row of await rows.all()) {
    const id = await row.getAttribute('data-study')
    if (true) {
      const thumb = row.locator('img')
      await thumb.scrollIntoViewIfNeeded()
      await thumb.evaluate((img) => img.decode())
      assert.ok(await thumb.evaluate((img) => img.naturalWidth > 0), `Thumbnail for ${id}`)
    }
    await row.click()
    const detail = scope.locator('.cv, .signed-study')
    await imageIn(detail, id)
    if (checkHeader) {
      const title = detail.locator('header').first()
      const bounds = await title.boundingBox()
      assert.ok(bounds && bounds.y >= 60 && bounds.y < 200, `Study header in view for ${id}`)
    }
    if (id === '1') {
      await detail.getByText('Signed as is', { exact: true }).waitFor()
      await takeScreenshot?.('signed-study')
      const slider = detail.getByRole('slider', { name: 'Slice' })
      const before = await slider.getAttribute('aria-valuenow')
      const bounds = await slider.boundingBox()
      await slider.click({ position: { x: bounds.width / 2, y: 2 } })
      assert.notEqual(await slider.getAttribute('aria-valuenow'), before)
    }
    const back = button(detail, 'Back to all reports')
    if (await back.isVisible()) await back.click()
  }
}

for (const [name, options] of Object.entries({
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: devices['iPhone 15 Pro'],
})) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: process.env.DEBRIEF_SINGLE_PROCESS ? ['--single-process', '--disable-gpu'] : [],
  })
  try {
    const page = await browser.newPage({ ...options, reducedMotion: 'reduce' })
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('response', (response) => { if (response.status() >= 400) errors.push(response.url()) })
    await page.route('**/*', (route) => route.request().url().startsWith(`${base}/`) ? route.continue() : route.abort())
    const shot = async (view) => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} ${view} horizontal fit`)
      if (screenshots) await page.screenshot({ path: join(screenshots, `${name}-${view}.png`), animations: 'disabled' })
    }

    await page.goto(`${base}/tour`)
    const night = page.locator('.tour-study[data-study]')
    assert.equal(await night.count(), 40)
    for (const row of await night.all()) {
      const id = await row.getAttribute('data-study')
      await row.click()
      await imageIn(page.locator('.tour-view'), id)
    }
    await button(page, 'Flag CTA chest for follow-up').click()
    await button(page, 'Flag CT A/P for follow-up').click()
    await button(page, '2 Sign-off').click()
    await page.locator('.tour-study').first().click()
    await imageIn(page.locator('.tour-signoff .ws-stack'), 'chest')
    await button(page, 'Attestation').click()
    await button(page, 'Sign').click()
    await button(page, 'Good call').click()
    await page.locator('.tour-study').last().click()
    await imageIn(page.locator('.tour-view'), 'good call')
    await button(page, '3 Next shift').click()
    for (const row of await page.locator('.tour-row .tour-study').all()) {
      const label = await row.innerText()
      await row.click()
      await imageIn(page.locator('.cv'), label)
    }
    await button(page, all).click()
    await allRows(page, (view) => shot(`next-shift-${view}`), name === 'phone')

    await button(page, '4 Phone').click()
    const frame = page.frameLocator('iframe')
    await frame.getByRole('heading', { name: 'Last night', exact: true }).waitFor()
    await homeRows(frame)
    await button(frame, all).click()
    await allRows(frame, (view) => shot(`frame-${view}`))

    await page.goto(`${base}/app`)
    await page.locator('.home-row').first().waitFor()
    await homeRows(page)
    await button(page, all).click()
    await allRows(page, shot)
    await button(page, 'Back to review').click()
    await button(page, 'Past shifts').click()
    const shifts = page.locator('.shifts-row')
    assert.equal(await shifts.count(), 6)
    for (let i = 1; i < await shifts.count(); i++) {
      await shifts.nth(i).click()
      await homeRows(page)
      await button(page, 'Past shifts').click()
    }

    await page.goto(`${base}/attending`)
    for (const row of await page.locator('.at-row').all()) {
      if ((await row.innerText()).includes('CT head')) {
        assert.equal(await row.locator('img').count(), 0)
        exceptions++
      } else await imageIn(row, 'attending row')
    }
    await page.goto(`${base}/story`)
    await button(page, 'Play the demo').click()
    await page.locator('.nt-view img.nt-on').waitFor()
    await imageIn(page.locator('.nt-view'), 'guided night')
    await page.locator('.demo-chapters button').nth(1).click()
    await imageIn(page.locator('.morning .ws-stack'), 'guided morning')
    assert.deepEqual(errors, [])
    console.log(`${name} passed`)
  } finally {
    await browser.close()
  }
}
console.log(`${loaded} image checks passed.`)
