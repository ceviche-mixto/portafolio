import { onMotionChange, paused } from './motion'
import { magic, poofDuration } from './poof'

type Effect = 'iris' | 'poof' | 'dive'
// Quien tiene el planeta en pantalla puede llevar la cámara hasta la página siguiente. Si acepta, devuelve cómo abandonar el viaje.
type Pilot = (url:URL, link:HTMLElement, done:()=>void) => (()=>void) | undefined
let pilot:Pilot | undefined
export const fly = (next:Pilot) => { pilot=next }
const root = document.documentElement
const hero = document.querySelector<HTMLElement>('.hero')
let layer:HTMLElement | undefined
let frame=0
let skip:(()=>void) | undefined
let fallback=0
const ease=(x:number)=>x*x*(3-2*x)
const jump=()=>document.dispatchEvent(new Event('scene-jump'))
// La boca se ve entera en el primer viaje de la visita; en los siguientes va a paso ligero.
function pace(arriving:boolean) {
  try {
    const known=!!sessionStorage.getItem('gl-mouth')
    if(arriving) sessionStorage.setItem('gl-mouth','1')
    return known ? 1.7 : 1
  } catch {return 1}
}

// Un solo plano por transición. No se sustituyen el documento, el historial
// ni los controladores de cada página al entrar en una ruta distinta.
function reset() {
  const wasPoof=root.classList.contains('poof-active'), wasDive=root.classList.contains('dive-active')
  clearTimeout(fallback)
  cancelAnimationFrame(frame)
  layer?.remove()
  layer=undefined
  skip=undefined
  root.classList.remove('iris-active','poof-active','dive-active','winking','revealing')
  delete root.dataset.arrival
  if(wasPoof) document.dispatchEvent(new Event('poof-end'))
  if(wasDive) document.dispatchEvent(new Event('dive-end'))
}

// Capa invisible: durante el viaje no se pulsa ni se desplaza nada.
function shield() {
  layer=document.createElement('div')
  layer.className='dive'
  layer.addEventListener('wheel',e=>e.preventDefault(),{passive:false})
  document.body.append(layer)
}

function play(kind:Effect, arriving:boolean, complete:()=>void) {
  const iris=kind==='iris'
  const overlay=document.createElement(iris?'div':'canvas')
  overlay.className=kind
  overlay.setAttribute('aria-hidden','true')
  overlay.addEventListener('wheel',e=>e.preventDefault(),{passive:false})
  layer=overlay
  document.body.append(overlay)

  const draw=iris?null:magic(overlay as HTMLCanvasElement)
  const style=overlay.style
  const radius=(r:number)=>style.setProperty('--radius',r+'px')
  let x=innerWidth*.5,y=innerHeight*.5,face=0
  if(iris && !arriving) {
    const [a,b]=[...document.querySelectorAll('.puppet .head i')].map(eye=>eye.getBoundingClientRect())
    x=(a.left+a.right+b.left+b.right)/4
    y=(a.top+a.bottom+b.top+b.bottom)/4
    face=Math.hypot(a.left-b.left,a.top-b.top)*3.1
  }
  const full=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+3
  style.setProperty('--cx',x+'px')
  style.setProperty('--cy',y+'px')
  const duration=iris?(arriving?600:1240):(arriving?poofDuration.in:poofDuration.out)
  const rate=iris?1:pace(arriving)
  const start=performance.now()
  // El primer pintado de la página de destino puede ocupar varios cuadros.
  // Darle margen mientras la boca tapa la pantalla, sin alargar la salida.
  const maxLag=arriving?1400:120
  let previous=start, elapsed=0
  function tick(now:number) {
    elapsed=Math.max(now-start-maxLag,elapsed+Math.min(50,Math.max(0,now-previous)))
    previous=Math.max(previous,now)
    const t=Math.min(duration,draw?elapsed*rate:Math.max(0,now-start))
    if(draw) draw(t,arriving)
    else if(arriving) radius(full*ease(t/duration))
    else if(t<540) radius(full+(face-full)*ease(t/540))
    else {
      root.classList.add('winking')
      radius(face*(1-ease(Math.max(0,t-1010)/230)))
    }
    if(t>=duration) complete()
    else frame=requestAnimationFrame(tick)
  }
  tick(start)
}

function reveal(kind:Effect) {
  if(paused()) return reset()
  root.classList.add(kind+'-active')
  skip=reset
  frame=requestAnimationFrame(()=>{
    // El salto de la página de destino se completa cubierto por la máscara.
    // Quien vuelve de una ficha llega a su proyecto, aunque entrara por otro.
    document.getElementById(root.dataset.back ?? location.hash.slice(1))?.scrollIntoView({behavior:'instant'})
    delete root.dataset.back
    jump()
    play(kind,true,reset)
    root.classList.add('revealing')
  })
}

function changeScene(url:URL,target:HTMLElement) {
  if(location.hash!==url.hash) history.pushState(null,'',url.hash)
  // Desbloquear primero el destino y actualizar el lienzo ya en su posición.
  jump()
  target.scrollIntoView({behavior:'instant'})
  jump()
  target.querySelector<HTMLElement>('h2')?.focus({preventScroll:true})
}

function depart(url:URL,kind:Effect,target:HTMLElement|null,link:HTMLElement) {
  document.dispatchEvent(new Event('finish-intro'))
  // Aprovechar la ida para solicitar el HTML sin ejecutar la otra página
  // hasta que la boca cubra la pantalla. El ancla se mantiene al navegar.
  if(kind!=='iris' && !target) {
    const hint=document.createElement('link')
    hint.rel='prefetch'
    hint.href=url.pathname+url.search
    document.head.append(hint)
  }
  let left=false, abandon:(()=>void) | undefined
  function navigate(animate=true) {
    if(left) return
    left=true
    abandon?.()
    cancelAnimationFrame(frame)
    skip=undefined
    if(!target) {
      if(animate) try {
        sessionStorage.setItem('gl-trip',JSON.stringify({url:url.href,kind,time:Date.now()}))
      } catch {}
      // Si el navegador cancela la salida, nunca dejar la página tapada.
      fallback=window.setTimeout(reset,6500)
      location.assign(url.href)
      return
    }
    changeScene(url,target)
    reset()
    if(animate && !paused()) {
      root.dataset.arrival=kind
      reveal(kind)
    }
  }
  skip=()=>navigate(false)
  if(!target) abandon=pilot?.(url,link,navigate)
  if(abandon) { kind='dive'; shield() }
  else play(kind,false,navigate)
  root.classList.add(kind+'-active')
}

document.addEventListener('click',event=>{
  if(event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  if(layer) return event.preventDefault()
  if(!(event.target instanceof Element)) return
  const link=event.target.closest<HTMLAnchorElement>('a[href]')
  if(!link || link.hasAttribute('download') || (link.target && link.target!=='_self')) return
  const url=new URL(link.href)
  if(url.origin!==location.origin || /\.[^/]+$/.test(url.pathname)) return

  const local=url.pathname===location.pathname && url.search===location.search
  const atCover=!!hero && scrollY<=1
  const target=local?document.getElementById(url.hash.slice(1)):null
  if(local) {
    // Los controles de capítulos, las demos y los enlaces de accesibilidad
    // conservan el desplazamiento interno y el foco del navegador.
    const fromCover=atCover && target?.closest('.scene:not(.hero)')
    const toCover=hero && !atCover && target?.id==='top'
    if(!fromCover && !toCover) return
  }
  if(paused()) {
    if(target) {
      event.preventDefault()
      changeScene(url,target)
    }
    return
  }
  event.preventDefault()
  depart(url,atCover?'iris':'poof',target,link)
})

document.addEventListener('keydown',event=>{
  if(!layer || event.ctrlKey || event.metaKey || event.altKey) return
  if(event.key==='Tab') return skip?.()
  event.preventDefault()
  if(event.key==='Escape') skip?.()
})
onMotionChange(()=>{if(paused()) skip?.()})
window.addEventListener('pagehide',reset)
// Si la portada se guardó a mitad de un viaje, world.ts lo deshace: quitarle la clase haría asomar el texto un instante.
window.addEventListener('pageshow',e=>{if(e.persisted && !root.classList.contains('dive-active')) reset()})
window.addEventListener('hashchange',reset)

const incoming=root.dataset.arrival
if(incoming==='poof'||incoming==='iris') reveal(incoming)
