import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const baseURL = process.env.PREVIEW_URL || 'http://127.0.0.1:4321'
const browser = await chromium.launch({ channel: 'chrome' })
const failures = []
const rows = []
await mkdir('.qa', {recursive:true})

async function intro() {
  const page = await browser.newPage({baseURL, viewport:{width:1440,height:900}})
  await page.addInitScript(() => {
    window.bootLog = []
    window.bootShift = 0
    new PerformanceObserver(list=>{
      for(const shift of list.getEntries()) if(!shift.hadRecentInput) window.bootShift += shift.value
    }).observe({type:'layout-shift',buffered:true})
    const observer = new MutationObserver(records => {
      for (const r of records) {
        if (r.target.id === 'boot') window.bootLog.push(performance.now())
      }
    })
    observer.observe(document, {subtree:true,attributes:true,attributeFilter:['hidden']})
  })
  const boot = page.locator('#boot')
  try {
    await page.goto('/',{waitUntil:'domcontentloaded'})
    await page.waitForTimeout(590)
    await page.screenshot({path:'.qa/intro.png'})
    await boot.waitFor({state:'hidden'})
    const log = await page.evaluate(()=>window.bootLog)
    assert.equal(log.length,2)
    assert.equal(await page.evaluate(()=>window.bootShift),0)
    assert.ok(log[1]-log[0]>=1250 && log[1]-log[0]<2000)
    await page.goto('/en')
    assert.deepEqual(await page.evaluate(()=>window.bootLog),[])
    for (const skip of ['Escape','click','reduce']) {
      await page.evaluate(()=>sessionStorage.clear())
      if (skip==='reduce') await page.emulateMedia({reducedMotion:'reduce'})
      await page.reload({waitUntil:'domcontentloaded'})
      if (skip==='reduce') assert.deepEqual(await page.evaluate(()=>window.bootLog),[])
      else {
        assert.ok(await boot.isVisible())
        if (skip==='Escape') await page.keyboard.press('Escape')
        else await boot.click()
      }
      assert.ok(await boot.isHidden())
    }
    console.log('Intro OK',Math.round(log[1]-log[0]),'ms')
  } finally { await page.close() }
}

async function gallery(page,id,images) {
  const area = page.locator('#'+id+' .gallery')
  for (const [i,src] of images.entries()) {
    const option=area.locator('button').nth(i)
    await option.click()
    assert.equal(await option.getAttribute('aria-pressed'),'true')
    assert.equal(await area.locator('img:not([hidden])').getAttribute('src'),'/images/projects/'+src)
  }
}

async function demos(page) {
  await page.locator('.primary').click()
  await gallery(page,'gradeo',['gradeo-busqueda.png','gradeo-ranking.webp'])
  await page.locator('[data-example="Ana García"]').click()
  assert.match(await page.locator('.results').innerText(),/100%/)
  const query=page.locator('#query')
  await query.fill('Garsía')
  assert.match(await page.locator('.results').innerText(),/García/)
  await query.fill('zzzz')
  assert.equal(await page.locator('.results p').count(),0)
  await page.keyboard.press('Shift+Tab')
  assert.ok(await page.evaluate(()=>document.activeElement.matches('[data-example]:focus-visible') &&
    getComputedStyle(document.activeElement).outlineColor==='rgb(0, 240, 255)'))
  await page.locator('[data-start="186"]').click()
  for (const width of [360,540]) {
    if (width===540) await page.locator('[data-size="540"]').click()
    await page.waitForFunction(w=>{
      const v=document.querySelector('video')
      return v.videoWidth===w && !v.seeking && Math.abs(v.currentTime-6.2)<.05
    },width)
  }
  await page.locator('#frame').press('End')
  assert.equal(await page.locator('#frame-id').textContent(),'450')
  await page.waitForFunction(()=>document.querySelector('video').currentTime>14.95)
  await gallery(page,'a21',['a21.webp','a21-catalog.webp'])
  for (const index of [1,2,0]) {
    await page.locator('[data-context]').nth(index).click()
    assert.ok(await page.locator('.answer').nth(index).isVisible())
  }
  // Señal conocida en memoria. Esta prueba no solicita el micrófono del equipo.
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async ()=>{
      const context=new AudioContext()
      const source=context.createOscillator()
      const sink=context.createMediaStreamDestination()
      source.connect(sink)
      source.start()
      window.testAudio={context,track:sink.stream.getAudioTracks()[0]}
      return sink.stream
    }
  })
  await page.locator('#mic').click()
  await page.waitForFunction(()=>document.querySelector('#mic').getAttribute('aria-pressed')==='true' &&
    [...document.querySelectorAll('.bands i')].some(el=>Number(el.style.transform.slice(7,-1))>.12))
  await page.locator('#mic').click()
  assert.equal(await page.evaluate(()=>window.testAudio.track.readyState),'ended')
  await page.evaluate(()=>window.testAudio.context.close())
  await page.locator('[data-position="10"]').click()
  assert.match(await page.locator('.chess p:visible').innerText(),/Bd3/)
  await page.locator('[data-position="17"]').click()
  await page.locator('#vision').click()
  assert.match(await page.locator('.chess p:visible').innerText(),/Rd8#/)
  assert.equal(await page.locator('.boxes:visible span').count(), 20)
  await gallery(page,'onectrl',['one-pos.webp','one-gym.webp','one-food.webp'])
}

async function check(lang,width,height) {
  const id=lang+'-'+width
  const mobile=width<=430
  const page=await browser.newPage({
    baseURL,viewport:{width,height},deviceScaleFactor:mobile?2:1,
    hasTouch:mobile,isMobile:mobile,permissions:['clipboard-read','clipboard-write'],
  })
  const errors=[]
  page.setDefaultTimeout(10000)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text())})
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url()+' '+r.status())})
  await page.addInitScript(()=>{
    sessionStorage.setItem('gl-boot','1')
    window.shifts=[]
    new PerformanceObserver(list=>{
      for (const e of list.getEntries()) if(!e.hadRecentInput) window.shifts.push(e.value)
    }).observe({type:'layout-shift', buffered:true})
  })
  try {
    await page.goto(lang==='es'?'/':'/en',{timeout:60000})
    await page.waitForSelector('.results p')
    await page.evaluate(()=>document.fonts.ready)
    assert.equal(await page.locator('html').getAttribute('lang'),lang)
    assert.equal(await page.locator('header .language [aria-current]').innerText(),lang.toUpperCase())
    assert.equal(await page.locator('#proyectos article').count(),6)
    assert.equal(await page.locator('#studio h3').innerText(),'Super Motion Studio')
    assert.equal(await page.locator('.hero img, .hero .track, .hero .terrain').count(),0)
    assert.equal(await page.locator('.hero').evaluate(el=>el.offsetHeight-innerHeight),0)
    assert.equal(await page.locator('.hero').evaluate(el=>el.offsetWidth-innerWidth),0)
    const confidential=await page.locator('#onectrl, .job').evaluateAll(nodes =>
      nodes.filter(n=>/OneCtrl/i.test(n.textContent)).map(n=>n.innerHTML).join(' '))
    assert.doesNotMatch(confidential,/sql|\brls\b|filtro|consulta|repositorio privado|filter|quer(?:y|ies)|private repo/i)
    const heroCV=page.locator('.hero a[download]')
    const filename='giancarlo-larios-cv-'+lang+'.pdf'
    assert.equal(await heroCV.getAttribute('href'),'/cv/'+filename)
    assert.equal(await page.locator('#trayectoria a[download]').count(),2)
    const [download]=await Promise.all([page.waitForEvent('download'),heroCV.click()])
    assert.equal(download.suggestedFilename(),filename)
    assert.deepEqual(await readFile(await download.path()),await readFile('public/cv/'+filename))
    const footer=page.locator('footer')
    assert.equal(await footer.locator('.language [aria-current]').innerText(),lang.toUpperCase())
    assert.equal(await footer.locator('nav a').count(),10)
    assert.ok(await footer.locator('nav a').evaluateAll(links=>links.every(a=>document.querySelector(a.hash))))
    assert.equal(await footer.locator('a[download]').count(),2)
    assert.equal(await footer.locator('a[href^="https:"]').count(),2)
    assert.match(await footer.innerText(), /Astro · TypeScript · Tailwind v4/)
    const canvas=page.locator('.field')
    const ratio=await canvas.evaluate(c=>c.width/c.clientWidth)
    assert.ok(ratio>0 && ratio<=(mobile?1.01:1.51))
    const motion=page.locator('[data-motion]')
    assert.equal(await page.locator('#proyectos [data-tilt]').count(),6)
    const small=await page.locator('a:visible,button:visible').evaluateAll(nodes=>nodes.filter(el=>{
      const r=el.getBoundingClientRect()
      return r.width<44 || r.height<44
    }).map(el=>el.outerHTML.slice(0,90)))
    assert.deepEqual(small,[])
    await page.evaluate(async()=>Promise.all([...document.images].map(img=>{img.loading='eager';return img.decode()})))
    await page.waitForTimeout(350)
    await page.screenshot({path:'.qa/'+id+'.png',fullPage:true,scale:'css'})
    const fps=await page.evaluate(duration=>new Promise(resolve=>{
      let frames=0
      requestAnimationFrame(start=>requestAnimationFrame(function sample(now){
        frames++
        if(now-start<duration)requestAnimationFrame(sample)
        else resolve(1000*frames/(now-start))
      }))
    }),width===1440?5000:2200)
    await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
    const violations=await page.evaluate(async()=>{
      const result=await window.axe.run()
      return result.violations.map(v=>({rule:v.id,nodes:v.nodes.map(n=>[n.target,n.failureSummary])}))
    })
    if (violations.length) failures.push({id,violations})
    await motion.click()
    const frozen=await canvas.evaluate(c=>c.toDataURL())
    await page.waitForTimeout(170)
    assert.ok(await canvas.evaluate((c,img)=>c.toDataURL()===img,frozen))
    for (const option of ['Matrix','Wireframe','Bayer']) {
      const button=page.locator('[data-mode="'+option+'"]')
      await button.click()
      assert.equal(await button.getAttribute('aria-pressed'),'true')
      if (option!=='Bayer') assert.ok(await canvas.evaluate((c,img)=>c.toDataURL()!==img,frozen))
    }
    await motion.click()
    if (width===1440 || width===375) await demos(page)
    if (width===1440) {
      await page.locator('#studio [data-tilt]').hover({position:{x:50,y:50}})
      await page.waitForFunction(()=>document.querySelector('#studio [data-tilt]').style.transform.includes('rotateX'))
    }
    await page.emulateMedia({reducedMotion:'reduce'})
    await motion.waitFor({state:'hidden'})
    assert.ok(await page.locator('.lift, [data-tilt], .project-plane article').evaluateAll(nodes=>
      nodes.every(n=>getComputedStyle(n).transform==='none')))
    await page.locator('[data-copy]').click()
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'cevichito.mixto3011@gmail.com')
    assert.equal(await footer.locator('.email').getAttribute('href'),'mailto:cevichito.mixto3011@gmail.com')
    await footer.locator('[data-top]').click()
    await page.waitForFunction(()=>scrollY===0)
    const end=await page.evaluate(()=>({
      overflow:document.documentElement.scrollWidth-innerWidth,
      cls:window.shifts.reduce((sum,n)=>sum+n,0),
    }))
    if (end.overflow || end.cls || errors.length) failures.push({id,end,errors})
    rows.push(`| [${id}](${id}.png) | 100dvh | ${end.cls} | ${end.overflow} px | ${errors.length} | ${violations.length} | ${fps.toFixed(2)} |`)
    console.log(id,{...end,errors:errors.length,axe:violations.length,fps:fps.toFixed(2)})
  } catch(e) {
    failures.push({id,error:e.message,errors})
    console.error(id,e.message.slice(0,380))
  } finally { await page.close() }
}

try {
  await intro().catch(e=>failures.push({intro:e.message}))
  for(const lang of ['es','en']) {
    for(const [w,h] of [[375,812],[1440,900],[320,568],[430,932],[768,1024]]) await check(lang,w,h)
  }
} finally { await browser.close() }

await writeFile('.qa/reporte.md',`# Portafolio v3 · Chrome headless

${new Date().toISOString()} · ${failures.length?'Revisar fallos':'Pruebas superadas'} · [Intro](intro.png)

| Captura | Portada | CLS | Desborde | Errores | Axe | FPS |
|---|---|---|---|---|---|---|
${rows.join('\n')}

Se verifican la intro por sesión, las salidas con Escape y clic, el movimiento reducido, los tres modos visuales, los enlaces del footer, la descarga del PDF, la copia de correo y la confidencialidad de OneCtrl. Se prueban las seis demos en 375 y 1440 px. Se usa una señal de prueba sintética para el analizador de LONDRES. Se comprueba que la pista se detiene al desactivarlo.

Los FPS miden la cadencia de requestAnimationFrame del Hero durante 5 s a 1440 px y 2,2 s en los demás anchos. Los móviles son emulados. Axe usa todas sus reglas predeterminadas, incluido contraste.
${failures.length?JSON.stringify(failures,null,2):''}
`)
if(failures.length) console.error(JSON.stringify(failures,null,2).slice(0,2000))
assert.equal(failures.length,0)
