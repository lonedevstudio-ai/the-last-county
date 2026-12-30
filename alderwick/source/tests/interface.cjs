const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path')
;(async () => {
  const base = path.resolve(__dirname, '../..')
  let launchOptions = {}
  if (process.env.TEST_CHROMIUM === 'server') {
    const chrome = require('@sparticuz/chromium')
    launchOptions = { executablePath: await chrome.executablePath(), args: chrome.args }
  }
  const browser = await chromium.launch(launchOptions)
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e)
      console.error(e)
    })
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await p.route('http://game.test/**', (r) =>
      r.fulfill({
        path: r.request().url().includes('handbook')
          ? path.join(base, 'handbook.html')
          : process.env.GAME_FILE || path.join(base, 'index.html'),
        contentType: 'text/html',
      }),
    )
    await p.goto('http://game.test/handbook.html')
    assert.equal(await p.locator('section[id^="facility-"]').count(), 13)
    assert.equal(await p.locator('#stores article').count(), 66)
    assert.equal(await p.locator('[id^="tech-"] article').count(), 56)
    assert.equal(await p.locator('#specialist article').count(), 6)
    await p.fill('input', 'suppression')
    assert((await p.locator('article:visible').count()) > 0)
    await p.selectOption('select', 'facility-2')
    assert(await p.locator('#facility-2 h2').isVisible())
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
    console.log('Mobile handbook navigation, resource, facility and research directories OK')
    await p.addInitScript(() => {
      const Old = window.Worker
      window.Worker = class extends Old {
        constructor(...a) {
          super(...a)
          window.game = this
          this.addEventListener('message', ({ data: d }) => {
            if (d.s) {
              window.state = d.s
              window.tick = d.tick
            }
          })
        }
      }
    })
    await p.goto('http://game.test/')
    const click = async (t) =>
      p.locator('#rows button').filter({ hasText: t }).first().tap({ timeout: 19000 })
    const back = async () => click('Back')
    const page = async () => p.locator('#page').innerText()
    const ss = async (name) => {
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth), name)
    }
    const slot = () => p.evaluate(() => JSON.parse(localStorage.getItem('alderwick-v4-1')))
    await click('Options')
    await click('Zombie Difficulty')
    await click('Speed per day')
    await click('Health cap')
    await click('Damage per day')
    await ss('difficulty')
    await back()
    await click('Population growth')
    await click('Minimum happiness')
    await click('Maturation speed')
    await ss('population')
    await back()
    await back()
    await click('New game')
    await click('Easy')
    await p.waitForFunction(() => window.state)
    await p.tap('#settings')
    await click('Options')
    await click('Zombie Difficulty')
    assert((await page()).includes('6%'))
    assert((await page()).includes('125%'))
    const a = await p.evaluate(() => window.tick)
    await p.waitForTimeout(500)
    assert.equal(await p.evaluate(() => window.tick), a)
    await back()
    await click('Population growth')
    assert((await page()).includes('1.5×'))
    await back()
    await back()
    await click('Save & return')
    await p.waitForSelector('#page.home')
    const v = await slot()
    assert.equal(v.s.settings.family.happiness, 70)
    assert.equal(v.s.settings.evolution.speed[0], 6)
    console.log('Saved settings, touch input, paused clock OK')
    await p.evaluate(() => {
      const key = 'alderwick-v4-1'
      let v = JSON.parse(localStorage[key])
      v.tick = 10190
      localStorage[key] = JSON.stringify(v)
    })
    await click('Load game')
    await click('Slot')
    await click('Load game')
    await p.waitForFunction(() => window.state.evolution.days === 1)
    await p.tap('#base')
    await click('Outbreak')
    const text = await page()
    assert(text.includes('1.06'))
    await ss('outbreak')
    await back()
    await click('Population')
    await click('Households')
    await back()
    await back()
    await click('Close')
    await p.tap('#settings')
    await click('Save & return')
    await p.waitForSelector('#page.home')
    await p.evaluate(() => {
      const key = 'alderwick-v4-1'
      let v = JSON.parse(localStorage[key])
      v.tick = 6000
      localStorage[key] = JSON.stringify(v)
    })
    await click('Load game')
    await click('Slot')
    await click('Load game')
    await p.waitForFunction(() => window.tick > 6000 && window.tick < 7200)
    await p.tap('#settings')
    await click('Sleep until dawn')
    await p.waitForFunction(() => window.state.sleeping)
    await p.tap('#settings')
    await click('Wake now')
    await p.waitForFunction(() => !window.state.sleeping)
    console.log('Outbreak and households, dawn load, sleep and wake OK')
    await p.tap('#settings')
    await click('Save & return')
    await p.waitForSelector('#page.home')
    const prior = await slot()
    // Simulate a browser where WebGL cannot start. Re-open the very same
    // campaign, on the same origin, using the automatic 2D rendering path.
    await p.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind === 'webgl2' ? null : original.call(this, kind, ...args)
      }
    })
    await p.reload()
    await p.waitForSelector('#page.home')
    assert.equal(await p.locator('#enter').innerText(), '2D map')
    await click('Load game')
    await click('Slot')
    await click('Load game')
    await p.waitForFunction((t) => window.tick > t, prior.tick)
    assert.equal(await p.evaluate(() => state.settings.evolution.speed[0]), 6)
    await p.waitForFunction(() => {
      const canvas = document.querySelector('#view canvas')
      return canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] > 0
    })
    await p.tap('#base')
    await click('Logistics')
    await ss('logistics')
    console.log('Automatic Canvas fallback, village render, same-origin save load and mobile menu OK')
    assert.equal(errors.length, 0)
  } finally {
    await browser.close()
  }
})()
