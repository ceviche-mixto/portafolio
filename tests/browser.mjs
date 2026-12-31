import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const baseURL=process.env.PREVIEW_URL || 'http://localhost:4321'
// Playwright apaga la caché de «Atrás», que es la que permite volver de una ficha sin recargar. El micrófono es de mentira.
const browser=await chromium.launch({channel:'chrome',ignoreDefaultArgs:['--disable-back-forward-cache'],
  args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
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

async function playing(page,selector='main video') {
  const video=page.locator(selector)
  await video.scrollIntoViewIfNeeded()
  await page.waitForFunction(selector=>{
    const v=document.querySelector(selector)
    return v && v.readyState>=2 && !v.paused && v.currentTime>0
  },selector)
  const info=await video.evaluate(v=>[v.readyState,v.paused,v.currentTime,v.loop,v.muted,v.playsInline,v.autoplay])
  assert.ok(info[0]>=2 && !info[1] && info.slice(3).every(Boolean))
  await page.waitForFunction(([selector,time])=>document.querySelector(selector).currentTime!==time,[selector,info[2]])
  await video.evaluate(v=>{v.currentTime=v.duration-.15})
  await page.waitForFunction(selector=>{
    const v=document.querySelector(selector)
    return !v.seeking && v.currentTime<1.5 && !v.paused
  },selector)
  return 'readyState '+info[0]+', paused '+info[1]
}

async function zoom(page,trigger,close) {
  const dialog=page.locator('.lightbox')
  await trigger.click()
  assert.ok(await dialog.isVisible())
  await dialog.locator('img').evaluate(img=>img.decode())
  assert.equal(await dialog.locator('img').getAttribute('src'),await trigger.locator('img').evaluate(img=>img.currentSrc))
  const magnify=dialog.locator('.magnify')
  if(!await dialog.locator('.viewport').evaluate(v=>v.scrollWidth>v.clientWidth)) await magnify.click()
  assert.ok(await dialog.locator('.viewport').evaluate(v=>v.scrollWidth>v.clientWidth))
  assert.ok(await dialog.locator('.dismiss').evaluate(b=>{
    const r=b.getBoundingClientRect()
    return r.top>=0 && r.right<=innerWidth && r.height>=44 && b.contains(document.elementFromPoint(r.x+20,r.y+20))
  }))
  if(close==='escape') await page.keyboard.press('Escape')
  else if(close==='outside') await page.mouse.click(5,5)
  else await dialog.locator('.dismiss').click()
  await dialog.waitFor({state:'hidden'})
  assert.ok(await trigger.evaluate(el=>el===document.activeElement))
}

async function inspect(page,label,stage,errors) {
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(()=>Promise.all([...document.images].filter(img=>img.src && !img.closest('[hidden],[inert]')).map(img=>{
    img.loading='eager'
    return img.decode()
  })))
  await page.waitForTimeout(100)
  const shot=label+'.png'
  await page.screenshot({path:'.qa/'+shot,fullPage:!stage,scale:'css'})
  const state=await page.evaluate(async stage=>{
    const {violations}=await window.axe.run()
    const invalid=violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])])
    const clipped=[]
    if(stage){
      for(const el of document.querySelectorAll('.scene:not([inert]) :is(h1,h2,a,button,video,img)')){
        if(el.closest('[inert],[hidden]') || !el.offsetWidth)continue
        const r=el.getBoundingClientRect()
        if(r.left < -1 || r.right>innerWidth+1)clipped.push([el.outerHTML.slice(0,80),r.x,r.y,r.bottom])
      }
      if(!document.documentElement.classList.contains('cover-locked') &&
        (innerHeight>=document.documentElement.scrollHeight || getComputedStyle(document.body).overflowY==='hidden'))clipped.push('scroll')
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

async function atProject(page,id) {
  await page.waitForSelector('.index a[href="#'+id+'"][aria-current]',{state:'attached'})
  await page.waitForFunction(id=>{
    const y=document.getElementById(id).getBoundingClientRect().top
    return Math.abs(y-document.querySelector('header').offsetHeight-document.querySelector('.index').offsetHeight)<2
  },id)
}

async function enterProjects(page,tag,mobile) {
  const fits=await page.evaluate(()=>document.querySelector('.hero').getBoundingClientRect().bottom<=innerHeight+2)
  assert.equal(await page.locator('html.cover-locked').count(),Number(fits))
  const motto=()=>page.locator('.interlude').evaluate(e=>getComputedStyle(e).opacity)
  assert.equal(await motto(),'0','El lema no puede asomar bajo la carátula')
  assert.ok(await page.locator('.deck').isHidden(),'La portada debe ocultar la navegación inferior')
  for (const selector of ['#name','.hero .puppet']) {
    const centered=await page.locator(selector).evaluate(el=>{
      const box=el.getBoundingClientRect()
      return Math.abs(box.x+box.width/2-document.documentElement.clientWidth/2)<4
    })
    assert.ok(centered,selector+' debe estar centrado')
  }
  const title=page.locator('#name canvas.lettering')
  assert.ok(await title.isVisible())
  assert.ok(await title.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n>0)))
  const scroll=()=>mobile?swipe(page,false):page.mouse.wheel(0,130)
  if(fits) {
    assert.ok(await page.evaluate(()=>document.querySelector('.hero .actions').getBoundingClientRect().bottom<=innerHeight+2))
    // Un roce de la rueda no saca de la portada; un gesto claro la abre con el guiño.
    if(!mobile) {
      await page.mouse.wheel(0,20)
      await page.waitForTimeout(250)
      assert.equal(await page.locator('html.iris-active').count(),0)
      assert.equal(await page.evaluate(()=>scrollY),0)
    }
  }
  const cta=page.locator('.hero .primary')
  if(fits && (mobile?tag.startsWith('en'):tag==='es-1440')) await scroll()
  else if(mobile) await cta.tap()
  else await cta.press('Enter')
  if(fits) {
    await page.waitForSelector('html.iris-active.winking')
    if(tag==='es-1440') await page.screenshot({path:'.qa/guino.png'})
    await page.waitForSelector('html.iris-active',{state:'detached'})
    assert.equal(await page.evaluate(()=>document.activeElement.id),'gradeo-title')
  }
  await atProject(page,ids[0])
  await page.locator('.deck').waitFor({state:'visible'})
  assert.equal(await page.locator('html:is(.cover-locked,.iris-active,.winking)').count(),0)
  // Tras la transición se recupera el desplazamiento vertical nativo.
  const y=await page.evaluate(()=>scrollY)
  await scroll()
  await page.waitForFunction(top=>scrollY>top,y)
  assert.equal(await motto(),'1')
  await page.waitForTimeout(420)
}

async function home(page,tag,path,mobile,errors) {
  await page.locator('.hero .puppet img[src="/images/brand/giancarlo-cuerpo.webp"]').first().evaluate(img=>img.decode())
  assert.equal(await page.locator('[data-mode],[data-motion],a[download],#mic').count(),0)
  assert.equal(await page.locator('.hero .button').last().getAttribute('href'),path+'cv')
  assert.equal(await page.locator('footer a.email').getAttribute('href'),'mailto:giancarlolarios123@gmail.com')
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
  await playing(page,'.sky video')
  await enterProjects(page,tag,mobile)
  for(const [i,id] of ids.entries()) {
    if(i===1 && mobile) await swipe(page,true)
    else if(i===2) await page.keyboard.press('ArrowRight')
    else if(i && mobile) await page.locator('.index select').selectOption(id)
    else if(i) await page.locator('.index a').nth(i).click()
    else await page.locator('header nav a').first().click()
    const area=page.locator('[data-project="'+id+'"]')
    await atProject(page,id)
    assert.equal(await page.locator('.language a').last().evaluate(a=>a.hash),'#'+id)
    const url=path+(path==='/'?'proyectos/':'projects/')+id
    assert.equal(await area.locator('.primary').getAttribute('href'),url)
    assert.equal(await area.locator('.button').last().getAttribute('href'),url+'#demo')
    if(id==='onectrl') confidential(await area.innerText())
    const note=await area.locator('video').count()?await playing(page,'#'+id+' video'):''
    const row=await inspect(page,tag+'-stage-'+id,true,errors)
    row.note=note
    await area.locator('.swap').click()
    assert.ok(await area.locator('img:visible').first().isVisible())
    await zoom(page,area.locator('.zoomable:visible'),['button','escape','outside'][i%3])
    if(!mobile && !i) {
      await area.locator('h2 a').hover()
      await page.waitForSelector('.hover-preview.visible')
      await page.mouse.move(0,0)
      // Pulsar el barrio que asoma a la derecha del planeta lleva al proyecto siguiente.
      await page.waitForFunction(()=>document.querySelector('.planet')?.style.visibility==='visible')
      const shot=await area.locator('.zoomable:visible').boundingBox()
      await page.mouse.click(shot.x+shot.width+46,shot.y-5)
      await atProject(page,ids[1])
    }
  }
  await page.keyboard.press('ArrowDown')
  await page.waitForSelector('.deck a[href="#trayectoria"][aria-current]')
  await page.waitForTimeout(580)
  await inspect(page,tag+'-end',true,errors)
  assert.equal(await page.locator('.career .button').getAttribute('href'),path+'cv')
  await page.locator('[data-copy]').click()
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'giancarlolarios123@gmail.com')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.locator('.brand').click()
  // Esperar a que el salto de ancla haya dibujado la escena estática.
  await page.waitForFunction(()=>scrollY===0)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  assert.ok(await page.locator('canvas.field,canvas.lettering').evaluateAll(async list=>{
    const frozen=list.map(c=>c.toDataURL())
    await new Promise(resolve=>setTimeout(resolve,160))
    return list.length===2 && list.every((c,i)=>c.toDataURL()===frozen[i])
  }))
  await page.locator('.hero .primary').click()
  assert.equal(await page.locator('html:is(.iris-active,.winking)').count(),0)
  await atProject(page,ids[0])
  await page.keyboard.press('ArrowUp')
  assert.ok(await page.locator('.hero').isVisible())
  await page.locator('header nav a').last().click()
  assert.ok(await page.locator('footer').isVisible())
  await page.locator('.deck a').nth(1).click()
  assert.ok(await page.locator('[data-project=gradeo]').isVisible())
  console.log(tag,'scroll',fps,'fps')
}

function confidential(copy) {
  assert.doesNotMatch(copy,/sql|\brls\b|schema|repositorio privado|private repo|\btablas?\b|\btable names?\b|\bqueries\b|\w+_\w+/i)
}

// Cada ficha se juega con sus propios mandos: el 3D responde en el lienzo y el resultado se lee en la página.
async function play(page,id) {
  await page.waitForSelector('.set.live',{state:'attached'})
  const demo=page.locator('.play')
  const says=async text=>{
    await page.waitForFunction(([source])=>new RegExp(source).test(document.querySelector('.play .state').textContent),[text.source])
  }
  if(id==='gradeo') {
    await says(/^3 /)
    await demo.locator('[data-solve]').click()
    await says(/^(Sin cruces|No clashes)/)
    assert.equal(await demo.locator('.clash').count(),0)
  }
  if(id==='onectrl') {
    const rice=demo.locator('.items:not([hidden]) [data-item="0"]')
    assert.ok(await demo.locator('[data-pay]').isDisabled())
    await rice.click()
    await rice.click()
    assert.match(await rice.innerText(),/\b10\b/)
    await demo.locator('[data-pay]').click()
    await says(/49\.80/)
    confidential(await demo.innerText())
  }
  if(id==='studio') {
    const frame=demo.locator('output'), code=demo.locator('code')
    await demo.locator('.line input').press('End')
    assert.equal(await frame.innerText(),'150 / 150')
    const before=await code.innerText()
    await demo.locator('[data-key="around"]').press('ArrowRight')
    assert.notEqual(await code.innerText(),before)
    await demo.locator('[data-roll]').click()
    await page.waitForFunction(()=>document.querySelector('.toma output').textContent==='001 / 150')
    await page.waitForFunction(()=>document.querySelector('.toma output').textContent==='150 / 150')
  }
  if(id==='a21') {
    const hour=demo.locator('input'), clock=demo.locator('output b')
    await hour.press('Home')
    assert.equal(await clock.innerText(),'5:00')
    await hour.press('End')
    assert.equal(await clock.innerText(),'22:00')
  }
  if(id==='londres') {
    const mic=demo.locator('[data-mic]'), freeze=demo.locator('[data-freeze]')
    await freeze.click()
    assert.equal(await freeze.getAttribute('aria-pressed'),'true')
    await freeze.click()
    await mic.click()
    await says(/^(Te escucho|Silencio|Listening|Silence)/)
    await mic.click()
    await says(/^(Señal|Sample)/)
  }
  if(id==='cevichess') {
    // Solo con el teclado: torre de d1 a d8, mate.
    await page.locator('[data-sq="3"]').press('Enter')
    for(let rank=0;rank<7;rank++) await page.keyboard.press('ArrowUp')
    assert.match(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),/^d8, (destino|legal move)/)
    await page.keyboard.press('Enter')
    await says(/^17\.Rd8#\. /)
  }
  await page.evaluate(()=>document.activeElement.blur())
}

async function study(page,tag,id,path,errors) {
  if(id==='onectrl') confidential(await page.locator('main').innerText())
  const note=await page.locator('video').count()?await playing(page):''
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
  await page.waitForTimeout(420)
  const row=await inspect(page,tag+'-'+id,false,errors)
  row.note=note
  assert.equal(await page.locator('.next').getAttribute('href'),path+ids[(ids.indexOf(id)+1)%ids.length])
  await play(page,id)
  const buttons=page.locator('.gallery .choices button')
  for(const [i,button] of (await buttons.all()).entries()){
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'),'true')
    assert.ok(await page.locator('.gallery img').nth(i).isVisible())
    await page.locator('.gallery img').nth(i).evaluate(el=>el.decode())
    await zoom(page,page.locator('.gallery .zoomable').nth(i),['outside','button','escape'][i%3])
  }
  if(id==='gradeo'){
    await page.locator('[data-example="Ana García"]').click()
    assert.match(await page.locator('.results').innerText(),/100%/)
    await page.fill('#query','Garsía')
    assert.match(await page.locator('.results').innerText(),/García/)
    await page.fill('#query','zzzz')
    assert.equal(await page.locator('.results p').count(),0)
  }
  if(id==='onectrl'){
    assert.equal(await page.locator('video').count(),0)
    assert.equal(await page.locator('.spots a').getAttribute('href'),path+'studio#demo')
  }
  if(id==='londres') assert.equal(await page.locator('video').count(),0)
  if(id==='studio'){
    assert.equal(await page.locator('[data-clip]').first().getAttribute('data-clip'),'farmacia')
    const audio=page.locator('[data-audio]')
    await audio.click()
    assert.equal(await page.locator('.studio video').evaluate(v=>v.muted),false)
    await audio.click()
    await page.locator('[data-clip="studio"]').click()
    assert.ok(await audio.isHidden())
    await page.waitForFunction(()=>document.querySelector('#frame').max==='450')
    await page.locator('[data-start="186"]').click()
    await page.locator('[data-size="540"]').click()
    await page.waitForFunction(()=>{
      const v=document.querySelector('video')
      return v.videoWidth===540 && !v.seeking && Math.abs(v.currentTime-6.2)<.05
    })
    await page.locator('#frame').press('End')
    assert.equal(await page.locator('#frame-id').textContent(),'450')
    for(const key of ['farmacia','luz','demo','midnight','arcade','coco']){
      const fps=['luz','midnight'].includes(key)?24:30
      await page.locator('[data-clip="'+key+'"]').click()
      await page.waitForFunction(({key,fps})=>{
        const v=document.querySelector('.studio video')
        return v.readyState>=2 && v.currentSrc.includes('/'+key+'-') &&
          +document.querySelector('#frame').max===Math.round(v.duration*fps)
      },{key,fps})
      await page.locator('.studio video').evaluate(v=>{v.pause(); v.currentTime=4})
      await page.waitForFunction(fps=>Number(document.querySelector('#frame-id').textContent)===4*fps,fps)
    }
  }
  if(id==='cevichess') {
    assert.equal(await page.locator('.puzzle,.squares,[data-position]').count(),0)
    assert.match(await page.locator('main').innerText(),/PeSTO/)
  }
  await page.locator('.next').scrollIntoViewIfNeeded()
  assert.ok(await page.evaluate(()=>scrollY>0))
}

async function checkTextLayer(page) {
  const title=page.locator('.textLayer span').filter({hasText:/GIANCARLO/}).first()
  // Con zoom en móvil el nombre completo supera el ancho de la ventana.
  await title.evaluate(el=>el.scrollIntoView({block:'center',inline:'start',behavior:'instant'}))
  const box=await title.boundingBox()
  const paper=await page.locator('.paper').boundingBox()
  const end=Math.min(box.x+box.width-1,paper.x+paper.width-12)
  const y=box.y+box.height/2
  await page.mouse.move(box.x+1,y)
  await page.mouse.down()
  await page.mouse.move(end,y,{steps:10})
  await page.mouse.up()
  assert.match(await page.evaluate(()=>String(getSelection())),box.width>paper.width ? /GIANCARLO.*LUC/i : /GIANCARLO.*LARIOS/i)
  await page.evaluate(()=>getSelection().removeAllRanges())
}

async function cv(page,tag,lang,errors){
  await page.waitForSelector('.paper[aria-busy=false]')
  const row=await inspect(page,tag+'-cv',false,errors)
  const filename='giancarlo-larios-cv-'+lang+'.pdf'
  assert.equal(await page.locator('a[download]').getAttribute('href'),'/cv/'+filename)
  assert.match(await page.locator('[data-transcript]').textContent(),lang==='es'?/Desarrollador/i:/Software Developer/i)
  await checkTextLayer(page)
  const links=page.locator('.paper .annotationLayer a[href]')
  assert.equal(await links.count(),5)
  for (const link of await links.all()) {
    // Playwright verifica el clic sin abrir el correo ni salir del sitio.
    await link.click({trial:true})
  }
  await page.locator('.tools button').click()
  assert.ok(await page.locator('.paper').evaluate(el=>el.scrollWidth>el.clientWidth))
  await checkTextLayer(page)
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
  page.setDefaultTimeout(14000)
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
        assert.deepEqual(await page.evaluate(()=>[
          ...[...document.links].filter(link=>{
            const external=/^https?:$/.test(link.protocol) && link.origin!==location.origin
            return external ? link.target!=='_blank' || !link.relList.contains('noopener') : !!link.target
          }).map(a=>a.href),
          ...[...document.querySelectorAll('video')].filter(v=>v.controls!==!!v.closest('.studio,[data-project="studio"]') || !v.loop || !v.muted || !v.playsInline).map(v=>v.outerHTML),
          ...[...document.querySelectorAll('main img:not(.zoomable img,.faces img[alt=""],[data-clip] img[alt=""],.puppet img[alt=""],.set img)')].map(img=>img.src)
        ]),[])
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

// La salida y la llegada ocurren en documentos distintos. Registrar los
// cambios desde el inicio evita perder el iris si el PDF tarda en cargar.
async function follow(page,selector,url,effect) {
  await page.evaluate(()=>{
    sessionStorage.removeItem('qa-departure')
    const root=document.documentElement
    new MutationObserver(()=>{
      if(root.matches('.iris-active.winking')) sessionStorage.setItem('qa-departure','iris')
      if(root.matches('.poof-active')) sessionStorage.setItem('qa-departure','poof')
    }).observe(root,{attributes:true,attributeFilter:['class']})
  })
  await page.locator(selector).click()
  await page.waitForURL(url)
  await page.locator('html[data-arrival]').waitFor({state:'detached'})
  assert.deepEqual(await page.evaluate(()=>[sessionStorage.getItem('qa-departure'),window.arrival??null]),
    [effect,effect],url)
}

// De la portada a una ficha, de ahí a la siguiente y vuelta, sin tapar nunca la página. Escape llega antes.
async function trips() {
  const page=await browser.newPage({baseURL,viewport:{width:1440,height:900}}), errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const enter=async (id,rest=900)=>{
    await page.waitForFunction(()=>document.querySelector('.planet').style.visibility==='visible' && !document.querySelector('html.dive-active'))
    await page.waitForTimeout(rest)
    await page.locator('#'+id+' .primary').click()
    await page.waitForSelector('html.dive-active')
  }
  try {
    await page.addInitScript(()=>{
      sessionStorage.setItem('gl-boot','1')
      // Cambiar el tamaño vacía el lienzo: cuenta los cuadros que terminan sin haberlo vuelto a dibujar.
      if (location.pathname!=='/') return
      const size=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,'height'), gl=WebGL2RenderingContext.prototype, paint=gl.drawArrays, empty=new Set()
      window.blank=0
      Object.defineProperty(HTMLCanvasElement.prototype,'height',{...size,set(v){size.set.call(this,v); if (this.closest('.planet')) empty.add(this)}})
      gl.drawArrays=function(...a){if (!this.getParameter(this.FRAMEBUFFER_BINDING)) empty.delete(this.canvas); return paint.apply(this,a)}
      const watch=()=>requestAnimationFrame(()=>{setTimeout(()=>{window.blank+=empty.size}); watch()})
      watch()
    })
    await page.goto('/#gradeo')
    await enter('gradeo',3600)   // con la portada ya en reposo, que dibuja la mitad de los cuadros
    await page.waitForURL('/proyectos/gradeo')
    assert.equal(await page.locator('html').getAttribute('data-arrival'),'dive')
    await page.waitForSelector('.set.live',{state:'attached'})
    await page.locator('.next').click()
    await page.waitForSelector('.trip canvas')
    await page.waitForURL('/proyectos/onectrl')
    await page.waitForSelector('.set.live',{state:'attached'})
    await page.locator('.return a').click()
    // Una página restaurada no vuelve a emitir «load».
    await page.waitForURL('/#gradeo',{waitUntil:'commit'})
    assert.ok(await page.evaluate(()=>performance.getEntriesByType('navigation')[0].type!=='back_forward'),'La portada debe volver sin recargarse')
    await page.locator('html.dive-active').waitFor({state:'detached'})
    await atProject(page,'onectrl')
    await page.waitForFunction(()=>document.querySelector('.planet canvas').clientWidth<innerWidth)
    await page.waitForTimeout(200)
    assert.equal(await page.evaluate(()=>window.blank),0,'El planeta no puede quedarse vacío al aterrizar')
    await enter('onectrl')
    await page.waitForURL('/proyectos/onectrl')
    await page.waitForSelector('.set.live',{state:'attached'})
    // Girar el móvil o cambiar la ventana, en la ficha o en la portada, no cambia de proyecto.
    await page.setViewportSize({width:820,height:1100})
    await page.locator('.return a').click()
    await page.waitForURL('/#gradeo',{waitUntil:'commit'})
    await page.locator('html.dive-active').waitFor({state:'detached'})
    await atProject(page,'onectrl')
    await page.setViewportSize({width:1440,height:900})
    await atProject(page,'onectrl')
    await enter('onectrl')
    const start=Date.now()
    await page.keyboard.press('Escape')
    await page.waitForURL('/proyectos/onectrl')
    assert.ok(Date.now()-start<1100,'Escape debe saltarse el viaje')
    assert.equal(await page.locator('html[data-arrival]').count(),0)
    // Con una ventana hija el navegador no guarda la portada: la vuelta la recarga y también llega al último proyecto.
    const [child]=await Promise.all([page.waitForEvent('popup'),page.evaluate(()=>{open('about:blank')})])
    await page.goto('/#gradeo')
    await page.locator('#gradeo .actions a').nth(1).click()
    await page.waitForURL('/proyectos/gradeo#demo')
    await page.waitForSelector('.set.live',{state:'attached'})
    await page.locator('.next').click()
    await page.waitForURL('/proyectos/onectrl')
    await page.waitForSelector('.set.live',{state:'attached'})
    await page.locator('.return a').click()
    await page.waitForURL('/#gradeo')
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('navigation')[0].type),'back_forward')
    await page.locator('html[data-arrival]').waitFor({state:'detached'})
    await atProject(page,'onectrl')
    await child.close()
    await page.goto('/proyectos/onectrl')
    // En pausa se cambia de página sin ninguna animación.
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.locator('.next').click()
    await page.waitForURL('/proyectos/studio')
    assert.equal(await page.locator('html[data-arrival],.trip').count(),0)
    // Y las demos llegan a su resultado de una vez, sin seguir dibujando.
    await page.goto('/proyectos/gradeo')
    await page.waitForSelector('.set.live',{state:'attached'})
    await page.locator('[data-solve]').click()
    await page.waitForTimeout(400)
    assert.equal(await page.evaluate(()=>new Promise(resolve=>{
      const ask=window.requestAnimationFrame
      let asked=0
      window.requestAnimationFrame=f=>{asked++; return ask(f)}
      setTimeout(()=>resolve(asked),400)
    })),0,'En pausa no debe quedar ningún bucle')
    assert.deepEqual(errors,[])
  } finally {await page.close()}
}

async function boot(){
  const page=await browser.newPage({baseURL,viewport:{width:1440,height:900}})
  try {
    await page.addInitScript(()=>{
      new MutationObserver(()=>{
        window.arrival??=document.documentElement?.dataset.arrival
      }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-arrival']})
    })
    await page.goto('/',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('html.entering')
    await page.waitForTimeout(480)
    await page.screenshot({path:'.qa/intro.png'})
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('html.entering').count(),0)
    await page.reload()
    assert.equal(await page.locator('html.entering').count(),0)
    for(const reduced of [false,true]) {
      if(reduced) {
        await page.emulateMedia({reducedMotion:'reduce'})
        await page.locator('.brand').click()
        await page.waitForFunction(()=>scrollY===0)
      }
      await follow(page,'.hero a[href="/cv"]','/cv',reduced?null:'iris')
      await page.waitForSelector('.paper[aria-busy=false]')
      await follow(page,'header a[href="/#proyectos"]','/#proyectos',reduced?null:'poof')
      await atProject(page,ids[0])
    }
    await page.emulateMedia({reducedMotion:'no-preference'})
    // Una URL compartida debe ir al proyecto sin mostrar la portada ni cerrar el iris.
    await page.evaluate(()=>sessionStorage.removeItem('gl-boot'))
    await page.goto('/en#onectrl')
    await atProject(page,'onectrl')
    assert.equal(await page.locator('html:is(.entering,.cover-locked,.iris-active)').count(),0)
    // Esperar la composición del ancla inicial antes de mandar la rueda.
    await page.evaluate(async()=>{
      await document.fonts.ready
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    })
    await page.mouse.move(250,360)
    await page.mouse.wheel(0,-5000)
    await page.waitForFunction(()=>scrollY===0)
    await page.mouse.wheel(0,130)
    await page.waitForFunction(()=>scrollY>0)
  } finally {await page.close()}
}

try {
  await boot()
  await trips()
  for(const [w,h] of [[320,568],[1440,900],[375,812]]) {
    for(const lang of ['es','en'])await check(lang,w,h)
  }
} finally {await browser.close()}

await writeFile('.qa/reporte.md',`# Portafolio v3 · Playwright y axe-core

${new Date().toISOString()} · Chrome ${browser.version()} · ${results.length} capturas · ${failures.length} fallos · [Intro](intro.png)

Matriz de 16 rutas a 320 × 568, 375 × 812 y 1440 × 900. Las portadas incluyen las tres escenas y los seis proyectos. Se prueban la portada fija, la barra inferior, el [guiño](guino.png), la transición de la portada al CV y del CV a proyectos, el desplazamiento posterior con rueda o gestos táctiles, los enlaces directos, el teclado, el movimiento reducido, el portapapeles y las demos.

CLS suma los desplazamientos sin entrada reciente durante cada visita. El desborde mide píxeles horizontales. Axe aplica las reglas predeterminadas. Los fps indican la cadencia de requestAnimationFrame durante 2,5 s en la portada. Chrome sin interfaz y móviles emulados no equivalen a hardware físico.

Se comprueba que el video avance con sonido desactivado y reproducción en bucle, que cada PDF renderice texto en su idioma y se descargue sin cambios, y que el contenido de OneCtrl evite términos de implementación interna. El filtro de texto complementa la revisión manual de las capturas públicas.

| Captura | CLS | Desborde | Consola y red | Axe | Contraste | Medición |
|---|---:|---:|---:|---:|---:|---|
${results.map(r=>'| ['+r.label+']('+r.shot+') | '+[r.cls,r.overflow,r.errors,r.axe,r.contrast,r.note||''].join(' | ')+' |').join('\n')}

${failures.length?JSON.stringify(failures,null,2):'Todas las comprobaciones pasaron.'}
`)
assert.equal(failures.length,0)
assert.equal(results.length,90)
