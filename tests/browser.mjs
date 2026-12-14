import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const baseURL=process.env.PREVIEW_URL || 'http://127.0.0.1:4321'
const browser=await chromium.launch({channel:'chrome'})
const ids=['gradeo','onectrl','studio','a21','londres','cevichess']
const results=[],failures=[]
await mkdir('.qa',{recursive:true})
const axe=await readFile('node_modules/axe-core/axe.min.js','utf8')

async function swipe(page,horizontal) {
  const cdp=await page.context().newCDPSession(page)
  for(let i=0;i<7;i++) {
    await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
      touchPoints:[{x:200-(horizontal?i*16:0),y:360-(horizontal?0:i*16)}]})
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await cdp.detach()
}

async function playing(page) {
  const video=page.locator('video:visible')
  await video.scrollIntoViewIfNeeded()
  await page.waitForFunction(()=>{
    const v=[...document.querySelectorAll('video')].find(v=>!v.closest('[hidden],[inert]'))
    return v && v.readyState>=2 && !v.paused && v.currentTime>0
  })
  const info=await video.evaluate(v=>[v.readyState,v.paused,v.currentTime,v.loop,v.muted,v.playsInline,v.autoplay])
  assert.ok(info[0]>=2 && !info[1] && info.slice(3).every(Boolean))
  await page.waitForTimeout(220)
  assert.notEqual(await video.evaluate(v=>v.currentTime),info[2])
  return 'readyState '+info[0]+', paused '+info[1]
}

async function inspect(page,label,stage,errors) {
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(()=>Promise.all([...document.images].filter(img=>img.src && !img.closest('[hidden],[inert]')).map(img=>{
    img.loading='eager'
    return img.decode()
  })))
  await page.waitForTimeout(100)
  const shot=label+'.png'
  await page.screenshot({path:'.qa/'+shot,fullPage:true,scale:'css'})
  const state=await page.evaluate(async stage=>{
    const {violations}=await window.axe.run()
    const invalid=violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])])
    const clipped=[]
    if(stage){
      const main=document.querySelector('main').getBoundingClientRect()
      for(const el of document.querySelectorAll('.scene:not([inert]) :is(h1,h2,a,button,video,img)')){
        if(el.closest('[inert],[hidden]') || !el.offsetWidth)continue
        const r=el.getBoundingClientRect()
        if(r.left < -1 || r.right>innerWidth+1 || r.top<main.top-1 || r.bottom>main.bottom+1)clipped.push([el.outerHTML.slice(0,80),r.x,r.y,r.bottom])
      }
      if(innerHeight!==document.documentElement.scrollHeight || scrollY || getComputedStyle(document.body).overflowY!=='hidden')clipped.push('scroll')
    }
    return {invalid,clipped,overflow:document.documentElement.scrollWidth-innerWidth,cls:window.shifts.reduce((a,b)=>a+b,0)}
  },stage)
  const {invalid,clipped,overflow,cls}=state
  const contrast=invalid.filter(([rule])=>rule.includes('contrast')).length
  results.push({label,shot,cls,overflow,errors:errors.length,axe:invalid.length,contrast})
  if(invalid.length || clipped.length || overflow || cls || errors.length){
    failures.push({label,...state,errors:[...errors]})
    console.error(label,JSON.stringify(failures.at(-1)).slice(0,480))
  }
  return results.at(-1)
}

async function home(page,tag,path,mobile,errors) {
  assert.equal(await page.locator('[data-mode],[data-motion],a[download],#mic').count(),0)
  assert.equal(await page.locator('.hero .button').last().getAttribute('href'),path+'cv')
  assert.equal(await page.locator('footer a.email').getAttribute('href'),'mailto:giancarlarios123@gmail.com')
  const fps=await page.evaluate(()=>new Promise(resolve=>{
    let frames=0
    requestAnimationFrame(start=>requestAnimationFrame(function sample(now){
      frames++
      if(now-start<2500) requestAnimationFrame(sample)
      else resolve((1000*frames/(now-start)).toFixed(2))
    }))
  }))
  const first=await inspect(page,tag,true,errors)
  first.note=fps+' fps'
  if(mobile) await swipe(page,false)
  else await page.mouse.wheel(0,130)
  await page.waitForSelector('.interlude:not([hidden])')
  await page.waitForSelector('.interlude',{state:'hidden'})
  for(const [i,id] of ids.entries()) {
    if(i===1 && mobile) await swipe(page,true)
    else if(i===2 && !mobile) await page.mouse.wheel(0,120)
    else if(i) await page.keyboard.press('ArrowRight')
    const area=page.locator('[data-project="'+id+'"]:not([inert])')
    await area.waitFor({state:'visible'})
    await page.waitForTimeout(600)
    const url=path+(path==='/'?'proyectos/':'projects/')+id
    assert.equal(await area.locator('.primary').getAttribute('href'),url)
    assert.equal(await area.locator('.button').last().getAttribute('href'),url+'#demo')
    if(id==='onectrl') confidential(await area.innerText())
    const note=await area.locator('video').count()?await playing(page):''
    const row=await inspect(page,tag+'-stage-'+id,true,errors)
    row.note=note
    await area.locator('.swap').click()
    assert.ok(await area.locator('img:visible').first().isVisible())
    if(!mobile && !i) {
      await area.locator('h2 a').hover()
      await page.waitForSelector('.hover-preview.visible')
      await page.mouse.move(0,0)
    }
  }
  await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(620)
  await inspect(page,tag+'-end',true,errors)
  assert.equal(await page.locator('.career .button').getAttribute('href'),path+'cv')
  await page.locator('[data-copy]').click()
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'giancarlarios123@gmail.com')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.locator('.brand').click()
  const frozen=await page.locator('canvas').evaluate(c=>c.toDataURL())
  await page.waitForTimeout(160)
  assert.ok(await page.locator('canvas').evaluate((c,f)=>c.toDataURL()===f,frozen))
  await page.locator('.hero .primary').click()
  assert.ok(await page.locator('.interlude').isHidden())
  await page.keyboard.press('ArrowUp')
  assert.ok(await page.locator('.hero').isVisible())
  await page.locator('header nav a').last().click()
  assert.ok(await page.locator('footer').isVisible())
  await page.locator('.deck a').nth(1).click()
  assert.ok(await page.locator('[data-project=gradeo]').isVisible())
  console.log(tag,'100dvh',fps,'fps')
}

function confidential(copy) {
  assert.doesNotMatch(copy,/sql|\brls\b|schema|repositorio privado|private repo|\btablas?\b|\btable names?\b|\bqueries\b|\w+_\w+/i)
}

async function study(page,tag,id,path,errors) {
  if(id==='onectrl') confidential(await page.locator('main').innerText())
  const note=await page.locator('video').count()?await playing(page):''
  await page.evaluate(()=>scrollTo(0,0))
  await page.waitForTimeout(420)
  const row=await inspect(page,tag+'-'+id,false,errors)
  row.note=note
  assert.equal(await page.locator('.next').getAttribute('href'),path+ids[(ids.indexOf(id)+1)%ids.length])
  const buttons=page.locator('.gallery button')
  for(const [i,button] of (await buttons.all()).entries()){
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'),'true')
    assert.ok(await page.locator('.gallery img').nth(i).isVisible())
    await page.locator('.gallery img').nth(i).evaluate(el=>el.decode())
  }
  if(id==='gradeo'){
    await page.locator('[data-example="Ana García"]').click()
    assert.match(await page.locator('.results').innerText(),/100%/)
    await page.fill('#query','Garsía')
    assert.match(await page.locator('.results').innerText(),/García/)
    await page.fill('#query','zzzz')
    assert.equal(await page.locator('.results p').count(),0)
  }
  if(id==='studio'){
    await page.locator('[data-start="186"]').click()
    await page.locator('[data-size="540"]').click()
    await page.waitForFunction(()=>{
      const v=document.querySelector('video')
      return v.videoWidth===540 && !v.seeking && Math.abs(v.currentTime-6.2)<.05
    })
    await page.locator('#frame').press('End')
    assert.equal(await page.locator('#frame-id').textContent(),'450')
  }
  if(id==='cevichess') {
    for(const [n,move] of [[10,'Bd3'],[17,'Rd8#'],[6,'Qb3']]){
      await page.locator('[data-position="'+n+'"]').click()
      assert.equal(await page.locator('.chess b:visible').innerText(),move)
    }
  }
  await page.locator('.next').scrollIntoViewIfNeeded()
  assert.ok(await page.evaluate(()=>scrollY>0))
}

async function cv(page,tag,lang,errors){
  await page.waitForSelector('.paper[aria-busy=false]')
  const row=await inspect(page,tag+'-cv',false,errors)
  const filename='giancarlo-larios-cv-'+lang+'.pdf'
  assert.equal(await page.locator('a[download]').getAttribute('href'),'/cv/'+filename)
  assert.match(await page.locator('[data-transcript]').textContent(),lang==='es'?/Desarrollador/i:/Software Developer/i)
  await page.locator('.tools button').click()
  assert.ok(await page.locator('.paper').evaluate(el=>el.scrollWidth>el.clientWidth))
  await page.locator('.tools button').click()
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('a[download]').click()])
  assert.equal(download.suggestedFilename(),filename)
  assert.deepEqual(await readFile(await download.path()),await readFile('public/cv/'+filename))
  row.note='PDF '+lang.toUpperCase()
}

async function check(lang,width,height) {
  const mobile=width<740
  const tag=lang+'-'+width
  const path=lang==='es'?'/':'/en/'
  const prefix=path+(lang==='es'?'proyectos/':'projects/')
  const page=await browser.newPage({baseURL,viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,
    permissions:['clipboard-read','clipboard-write']})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.addInitScript(()=>{
    sessionStorage.setItem('gl-boot','1')
    window.shifts=[]
    new PerformanceObserver(list=>{
      for(const shift of list.getEntries()) if(!shift.hadRecentInput)window.shifts.push(shift.value)
    }).observe({type:'layout-shift',buffered:true})
  })
  try {
    for(const id of ['home','cv',...ids]){
      errors.length=0
      const url=id==='home'?(lang==='es'?'/':'/en'):id==='cv'?path+'cv':prefix+id
      try {
        await page.emulateMedia({reducedMotion:'no-preference'})
        const response=await page.goto(url,{timeout:30000})
        assert.equal(response.status(),200)
        await page.addScriptTag({content:axe})
        assert.equal(await page.locator('html').getAttribute('lang'),lang)
        assert.equal(await page.locator('.language [aria-current]').innerText(),lang.toUpperCase())
        if(id==='home') await home(page,tag,path,mobile,errors)
        else if(id==='cv') await cv(page,tag,lang,errors)
        else await study(page,tag,id,prefix,errors)
        await page.waitForTimeout(100)
        assert.deepEqual(errors,[])
        assert.deepEqual(await page.evaluate(()=>window.shifts),[])
      } catch(e) {
        failures.push({tag,url,error:e.stack.slice(0,480),errors:[...errors]})
        console.error(failures.at(-1))
      }
    }
  } finally {await page.close()}
  console.log(tag,'done',failures.length,'failures')
}

async function boot(){
  const page=await browser.newPage({baseURL,viewport:{width:1440,height:900}})
  try {
    await page.goto('/',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('#boot:not([hidden])')
    await page.waitForTimeout(480)
    await page.screenshot({path:'.qa/intro.png'})
    await page.keyboard.press('Escape')
    assert.ok(await page.locator('#boot').isHidden())
    await page.reload()
    assert.ok(await page.locator('#boot').isHidden())
  } finally {await page.close()}
}

try {
  await boot()
  for(const [w,h] of [[320,568],[1440,900],[375,812]]) {
    for(const lang of ['es','en'])await check(lang,w,h)
  }
} finally {await browser.close()}

await writeFile('.qa/reporte.md',`# Portafolio v3 · Playwright y axe-core

${new Date().toISOString()} · Chrome ${browser.version()} · ${results.length} capturas · ${failures.length} fallos · [Intro](intro.png)

Matriz de 16 rutas a 320 × 568, 375 × 812 y 1440 × 900. Las portadas incluyen las tres escenas y los seis proyectos. En móvil se sintetizan gestos táctiles con CDP. En escritorio se usa la rueda. Se prueban teclado, enlaces, movimiento reducido, portapapeles y demos.

CLS suma los desplazamientos sin entrada reciente durante cada visita. El desborde mide píxeles horizontales. Axe aplica las reglas predeterminadas. Los fps indican la cadencia de requestAnimationFrame durante 2,5 s en la portada. Chrome sin interfaz y móviles emulados no equivalen a hardware físico.

Se comprueba que el video avance con sonido desactivado y reproducción en bucle, que cada PDF renderice texto en su idioma y se descargue sin cambios, y que el contenido de OneCtrl evite términos de implementación interna. El filtro de texto complementa la revisión manual de las capturas públicas.

| Captura | CLS | Desborde | Consola y red | Axe | Contraste | Medición |
|---|---:|---:|---:|---:|---:|---|
${results.map(r=>'| ['+r.label+']('+r.shot+') | '+[r.cls,r.overflow,r.errors,r.axe,r.contrast,r.note||''].join(' | ')+' |').join('\n')}

${failures.length?JSON.stringify(failures,null,2):'Todas las comprobaciones pasaron.'}
`)
assert.equal(failures.length,0)
assert.equal(results.length,90)
