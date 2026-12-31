import { paused, onMotionChange } from './motion'

const projects = [...document.querySelectorAll<HTMLElement>('[data-project]')]
const tabs = [...document.querySelectorAll<HTMLAnchorElement>('.index a')]
const steps = [...document.querySelectorAll<HTMLAnchorElement>('.deck a')]
const arrows = document.querySelectorAll<HTMLButtonElement>('[data-step]')
const now = document.querySelector<HTMLElement>('.now')!
const rule = document.querySelector<HTMLElement>('.rule i')!
const language = document.querySelectorAll<HTMLAnchorElement>('.language a')
const header = document.querySelector('header')!
const hero = document.querySelector<HTMLElement>('.hero')!
const scenes = document.querySelectorAll<HTMLElement>('.scene:not(.hero)')
const portrait = document.querySelector<HTMLElement>('.portrait')!
const index = document.querySelector<HTMLElement>('.index')!
const picker = index.querySelector('select')!
const end = projects.length + 1
export let stops: number[] = []
let current = -1
export let journey = 0
let past = 0     // lo que se ha bajado más allá de la última parada
let frame = ''   // la ventana con la que se midieron las paradas
const view = () => innerWidth+'x'+innerHeight
const root = document.documentElement

function syncCover(y:number) {
  const lock = y<=1 && ['', '#top', '#main'].includes(location.hash) &&
    header.offsetHeight+hero.offsetHeight<=innerHeight+2
  if (root.classList.contains('cover-locked')!==lock) {
    root.classList.toggle('cover-locked',lock)
    scenes.forEach(scene=>scene.inert=lock)
  }
}

function select(links: HTMLAnchorElement[], position: number) {
  links.forEach((link,i) => {
    if (i === position) link.setAttribute('aria-current','step')
    else link.removeAttribute('aria-current')
  })
}

function update() {
  if (frame!==view()) return measure()
  const y = Math.max(0,scrollY)
  syncCover(y)
  let i = 0
  while (i < end && y >= stops[i+1]) i++
  journey = i === end ? end : i + (y-stops[i]) / (stops[i+1]-stops[i])
  past = Math.max(0,y-stops[end])
  const exit=paused() ? 0 : Math.min(1,y/(innerHeight*.64))
  portrait.style.setProperty('--exit',String(exit*exit*(3-2*exit)))
  root.classList.toggle('scrolled',y>16)
  root.classList.toggle('show-deck',y>innerHeight*.52)
  rule.style.transform = 'scaleX('+Math.min(1,y/stops[end])+')'

  projects.forEach((project,n) => {
    const offset=Math.max(-1,Math.min(1,n+1-journey))
    const d=Math.abs(offset)
    project.style.setProperty('--phase',String(paused()?0:offset*d))
    project.style.setProperty('--distance',String(paused() ? 0 : d*d))
  })
  const position = Math.round(journey)
  if (position === current) return
  current = position
  const scene = current === 0 ? 0 : current === end ? 2 : 1
  select(steps,scene)
  select(tabs,current-1)
  picker.selectedIndex = Math.max(0,Math.min(current-1,tabs.length-1))
  now.textContent = scene === 1 ? '0'+current+' / 0'+projects.length : steps[scene].dataset.name!
  arrows[0].disabled = current === 0
  arrows[1].disabled = current === end
  const hash = scene === 1 ? tabs[current-1].hash : steps[scene].hash
  language.forEach(link=>link.hash=scene===2 && location.hash==='#contacto' ? '#contacto' : hash)
}

function measure() {
  const offset = header.offsetHeight+index.offsetHeight, before = frame && frame!==view() ? String(stops) : ''
  const i = Math.min(end-1,Math.floor(journey)), part = journey-i
  frame = view()
  stops = [0,...projects.map(node=>node.offsetTop-offset),
    document.querySelector<HTMLElement>('#trayectoria')!.offsetTop-header.offsetHeight]
  // Al girar el móvil o cambiar la ventana se conserva el proyecto, no la altura. Cada navegador avisa en un orden distinto.
  if (before && before!==String(stops)) scrollTo({top:stops[i]+(stops[i+1]-stops[i])*part+past,behavior:'instant'})
  update()
}

new ResizeObserver(measure).observe(document.body)
measure()
window.addEventListener('scroll', update, {passive:true})
document.addEventListener('scene-jump',update)
window.addEventListener('pageshow',update)
window.addEventListener('resize',measure)
window.addEventListener('hashchange',()=>{
  update()
  if (current === end) {
    language.forEach(link=>link.hash=location.hash==='#contacto' ? '#contacto' : '#trayectoria')
  }
})
onMotionChange(update)

function advance(delta: number, horizontal = false) {
  if (root.matches('.iris-active,.poof-active,[data-arrival]')) return
  // Al cerrar el zoom móvil el navegador puede centrar la captura enfocada.
  // Las flechas continúan desde ese proyecto si el foco sigue a la vista.
  const focus=document.activeElement
  const owner=focus?.closest<HTMLElement>('[data-project]')
  const box=owner && focus?.getBoundingClientRect()
  const origin=owner && box && box.bottom>0 && box.top<innerHeight
    ? projects.indexOf(owner)+1 : current
  let next = origin + delta
  if (horizontal && origin > 0 && origin < end) {
    if (next === 0) next = end-1
    if (next === end) next = 1
  }
  if (next < 0 || next > end) return
  const link = next === 0 ? steps[0] : next === end ? steps[2] : tabs[next-1]
  link.click()
  if (root.matches('.iris-active,.poof-active')) return
  const target = next === 0 ? document.querySelector('.hero') : document.querySelector(link.hash)
  target?.querySelector<HTMLElement>('h2')?.focus({preventScroll:true})
}

arrows.forEach(button => button.addEventListener('click',()=>advance(Number(button.dataset.step))))
picker.addEventListener('change',()=>tabs[picker.selectedIndex].click())
window.addEventListener('keydown',e=>{
  if(e.target === picker || e.target instanceof HTMLVideoElement || document.querySelector('dialog[open]') ||
    e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.defaultPrevented) return
  const keys: Record<string,number> = {ArrowLeft:-1, ArrowUp:-1, ArrowRight:1, ArrowDown:1}
  if (keys[e.key]) {
    e.preventDefault()
    advance(keys[e.key],e.key==='ArrowLeft'||e.key==='ArrowRight')
  }
})

// La portada fija no se desplaza: la rueda la abre con el mismo guiño que el botón.
let pushed=0, pushing=0
window.addEventListener('wheel',e=>{
  if (!root.classList.contains('cover-locked') || root.classList.contains('entering') || e.ctrlKey || document.querySelector('dialog[open]')) return
  pushed=e.timeStamp-pushing>260 ? e.deltaY : pushed+e.deltaY
  pushing=e.timeStamp
  if (pushed>60) { pushed=0; advance(1) }
},{passive:true})

// En los proyectos, la rueda y el desplazamiento vertical conservan la inercia nativa.
let start: Touch | undefined
window.addEventListener('touchstart',e=>{
  start=e.touches.length===1 && !document.querySelector('dialog[open]') && !(e.target instanceof HTMLVideoElement)
    ? e.touches[0] : undefined
},{passive:true})
window.addEventListener('touchcancel',()=>{start=undefined})
window.addEventListener('touchend',e=>{
  if (!start) return
  const dx=start.clientX-e.changedTouches[0].clientX
  const dy=start.clientY-e.changedTouches[0].clientY
  start=undefined
  if (Math.abs(dx)>60 && Math.abs(dx)>2*Math.abs(dy)) advance(Math.sign(dx),true)
  else if (dy>48 && root.classList.contains('cover-locked')) advance(1)
},{passive:true})
