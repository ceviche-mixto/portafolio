import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const baseURL = 'http://127.0.0.1:4321'
const browser = await chromium.launch({ channel: 'chrome' })
const failures = []
const rows = []
let fps = 0
await mkdir('.qa', {recursive: true})

try {
  for (const lang of ['es', 'en']) {
    for (const width of [375, 1440, 320, 430, 768]) {
      const mobile = width <= 430
      const full = width === 375 || width === 1440
      const id = lang + '-' + width
      const page = await browser.newPage({
        baseURL,
        viewport: {width, height: mobile ? 812 : 900},
        deviceScaleFactor: mobile ? 2 : 1,
        hasTouch: mobile,
        isMobile: mobile,
        reducedMotion: full ? 'no-preference' : 'reduce',
        permissions: ['clipboard-read', 'clipboard-write'],
      })
      page.setDefaultTimeout(30000)
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
      page.on('response', r => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()) })
      await page.addInitScript(() => {
        window.shifts = []
        new PerformanceObserver(list => {
          for (const e of list.getEntries()) {
            if (!e.hadRecentInput) window.shifts.push(e.value)
          }
        }).observe({type: 'layout-shift', buffered: true})
      })
      try {
        await page.goto(lang === 'es' ? '/' : '/en', {timeout: 60000})
        await page.waitForSelector('.results p')
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(500)
        assert.equal(await page.locator('html').getAttribute('lang'), lang)
        assert.equal(await page.locator('.language [aria-current]').innerText(), lang.toUpperCase())
        assert.equal(await page.locator('#proyectos article').count(), 5)
        const confidential = await page.locator('#onectrl, .job').evaluateAll(nodes =>
          nodes.filter(n => /OneCtrl/i.test(n.textContent)).map(n => n.innerHTML).join(' '))
        assert.doesNotMatch(confidential, /sql|\brls\b|filtro|consulta|repositorio privado|filter|quer(?:y|ies)|private repo/i)
        const heroCV = page.locator('.hero a[download]')
        const filename = 'giancarlo-larios-cv-' + lang + '.pdf'
        assert.equal(await heroCV.getAttribute('href'), '/cv/' + filename)
        assert.equal(await page.locator('#trayectoria a[download]').count(), 2)
        if (full) {
          const [download] = await Promise.all([page.waitForEvent('download'), heroCV.click()])
          assert.equal(download.suggestedFilename(), filename)
          assert.deepEqual(await readFile(await download.path()), await readFile('public/cv/' + filename))
        }
        const cvs = await page.locator('a[download]').evaluateAll(nodes => [...new Set(nodes.map(n => n.href))])
        assert.equal(cvs.length, 2)
        for (const url of cvs) {
          const pdf = await page.request.get(url)
          assert.equal((await pdf.body()).subarray(0, 5).toString(), '%PDF-')
        }
        const canvas = page.locator('canvas')
        const ratio = await canvas.evaluate(c => c.width / c.clientWidth)
        assert.ok(ratio > 0 && ratio <= (mobile ? 1.01 : 1.51))
        const runner = page.locator('.runner')
        const motion = page.locator('[data-motion]')
        const ground = await page.evaluate(() => {
          const hero = document.querySelector('.hero').getBoundingClientRect()
          const baseline = document.querySelector('.terrain').getBoundingClientRect().bottom
          const sprites = [...document.querySelectorAll('.terrain svg, .runner img')]
          return {
            inset: hero.bottom - baseline,
            complete: sprites.every(el => el.getBoundingClientRect().bottom <= baseline)
          }
        })
        assert.deepEqual(ground, {inset: 14, complete: true})
        assert.equal(await page.locator('#proyectos [data-tilt]').count(), 5)
        if (mobile || !full) {
          assert.ok(await page.locator('#proyectos .lift, [data-tilt]').evaluateAll(nodes =>
            nodes.every(n => getComputedStyle(n).transform === 'none')))
        }
        assert.ok(await page.locator('a, button:not([hidden])').evaluateAll(nodes => nodes.every(el => {
          const rect = el.getBoundingClientRect()
          return rect.width >= 44 && rect.height >= 44
        })))
        if (full) {
          const initial = await runner.evaluate(b => b.style.transform)
          await page.waitForTimeout(160)
          assert.notEqual(await runner.evaluate(b => b.style.transform), initial)
        } else {
          assert.ok(await motion.isHidden())
          const initial = await runner.evaluate(b => b.style.transform)
          await page.waitForTimeout(160)
          assert.equal(await runner.evaluate(b => b.style.transform), initial)
        }
        await page.evaluate(async () => {
          await Promise.all([...document.images].map(img => { img.loading = 'eager'; return img.decode() }))
        })
        await page.screenshot({path: '.qa/' + id + '.png', fullPage: true, scale: 'css'})
        if (id === 'es-1440') {
          fps = await page.evaluate(() => new Promise(resolve => {
            let frames = 0
            requestAnimationFrame(start => requestAnimationFrame(function sample(now) {
              frames++
              if (now - start < 5000) requestAnimationFrame(sample)
              else resolve(1000 * frames / (now - start))
            }))
          }))
          console.log('Hero fps:', fps.toFixed(2))
        }
        await page.addScriptTag({path: 'node_modules/axe-core/axe.min.js'})
        const violations = await page.evaluate(async () => {
          const result = await window.axe.run()
          return result.violations.map(v => ({rule: v.id, nodes: v.nodes.map(n => [n.target, n.failureSummary])}))
        })
        if (violations.length) failures.push({id, violations})
        const metrics = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          cls: window.shifts.reduce((sum, n) => sum + n, 0),
        }))
        if (metrics.overflow || metrics.cls) failures.push({id, metrics})
        if (full) {
          await page.waitForFunction(() => {
            const terrain = document.querySelector('.terrain').getBoundingClientRect()
            return terrain.bottom - document.querySelector('.runner').getBoundingClientRect().bottom > 50
          })
          const burst = await runner.evaluate(button => {
            const hero = button.closest('.hero').getBoundingClientRect()
            button.click()
            const bits = [...button.querySelectorAll('span')]
            for (const bit of bits) {
              const [animation] = bit.getAnimations()
              animation.currentTime = animation.effect.getTiming().duration * 0.95
            }
            return bits.length === 16 && bits.every(bit => {
              const r = bit.getBoundingClientRect()
              return r.top > hero.top && r.bottom < hero.bottom && r.left >= hero.left && r.right <= hero.right
            })
          })
          assert.ok(burst, 'Partículas fuera del Hero')
          await motion.click()
          assert.equal(await motion.getAttribute('aria-pressed'), 'true')
          const frozen = await runner.evaluate(b => b.style.transform)
          await page.waitForTimeout(200)
          assert.equal(await runner.evaluate(b => b.style.transform), frozen)
          if (mobile) await runner.tap()
          else await runner.press('Enter')
          assert.ok(await runner.locator('span').count() > 0)
          await runner.locator('span').first().waitFor({state: 'detached'})
          await motion.click()
          if (width === 1440) {
            const target = page.locator('#astra [data-tilt]')
            await target.hover({position: {x: 50, y: 50}})
            await page.waitForFunction(() => document.querySelector('#astra [data-tilt]').style.transform.includes('rotateX'))
            await page.waitForTimeout(200)
            const outside = await canvas.evaluate(c => c.style.transform)
            await page.waitForTimeout(200)
            assert.equal(await canvas.evaluate(c => c.style.transform), outside)
          }
          await page.locator('.primary').click()
          const input = page.locator('#query')
          await input.fill('Garsía')
          assert.match(await page.locator('.results').innerText(), /García/)
          await input.fill('zzzz')
          assert.equal(await page.locator('.results p').count(), 0)
          await page.keyboard.press('Shift+Tab')
          for (const selector of ['#gradeo a', '#query', '#astra', '.pair article', '.pair article', '#onectrl a']) {
            assert.ok(await page.evaluate(sel => {
              const el = document.activeElement
              return el.matches(sel + ':focus-visible') && getComputedStyle(el).outlineColor === 'rgb(0, 240, 255)'
            }, selector), selector + ' sin foco cian')
            await page.keyboard.press('Tab')
          }
          await page.locator('[data-copy]').click()
          assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await page.locator('.email').innerText())
        }
        const end = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          cls: window.shifts.reduce((sum, n) => sum + n, 0),
        }))
        if (end.overflow || end.cls || errors.length) failures.push({id, end, errors})
        rows.push(`| [${id}](${id}.png) | ${full ? 'Activo' : 'Reducido'} | ${ground.inset} px | ${end.cls} | ${end.overflow} px | ${errors.length} | ${violations.length} |`)
        console.log(id, {...end, errors: errors.length, axe: violations.length, contrast: violations.filter(v => v.rule === 'color-contrast').length})
      } catch (e) {
        failures.push({id, error: e.message, errors})
        console.error(id, e.message)
      } finally {
        await page.close()
      }
    }
  }
} finally {
  await browser.close()
}
await writeFile('.qa/reporte.md', `# Portada bilingüe · Chrome headless

${new Date().toISOString()} · ${failures.length ? 'Revisar fallos' : 'Pruebas superadas'}

| Captura | Movimiento | Suelo | CLS | Desborde | Errores | Axe |
|---|---|---|---|---|---|---|
${rows.join('\n')}

Frecuencia de requestAnimationFrame en el Hero durante cinco segundos a 1440 px: ${fps.toFixed(2)} fps.

En 375 y 1440 px se prueba el salto, la explosión, la descarga del PDF exacto por idioma, el foco por teclado, la búsqueda y el portapapeles. En cada ancho se revisan los controles, el suelo, los pinchos, los PDF de Trayectoria y la confidencialidad de OneCtrl. Los móviles son emulados.
${failures.length ? JSON.stringify(failures, null, 2) : ''}
`)
if (failures.length) console.error(JSON.stringify(failures, null, 2))
assert.equal(failures.length, 0)
