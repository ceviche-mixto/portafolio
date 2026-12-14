import { paused, onMotionChange } from './motion'

const scenes = [...document.querySelectorAll<HTMLElement>('.scene')]
const projects = [...document.querySelectorAll<HTMLElement>('[data-project]')]
const tabs = [...document.querySelectorAll<HTMLAnchorElement>('.index a')]
const steps = [...document.querySelectorAll<HTMLAnchorElement>('.deck a')]
const arrows = document.querySelectorAll<HTMLButtonElement>('[data-step]')
const now = document.querySelector<HTMLElement>('.now')!
const intro = document.querySelector<HTMLElement>('.interlude')!
let scene = 0, project = 0, timer = 0
const end = projects.length + 1

function finishIntro() {
  clearTimeout(timer)
  intro.hidden = true
}
onMotionChange(finishIntro)

function select(links: HTMLAnchorElement[], current: number) {
  links.forEach((link,i) => {
    if (i === current) link.setAttribute('aria-current','step')
    else link.removeAttribute('aria-current')
  })
}

function show(position: number, focus = false, initial = false, contact = false) {
  const index = position === 0 ? 0 : position === end ? 2 : 1
  const item = index === 1 ? position-1 : project
  const direction = index === scene ? Math.sign(item-project) : Math.sign(index-scene)
  const changeScene = scene !== index
  const kinetic = !initial && !paused() && scene === 0 && index === 1
  const target = changeScene ? scenes[index] : projects[item]
  finishIntro()
  scenes[scene].getAnimations().forEach(a=>a.finish())
  if (!initial && direction && !paused()) {
    if (kinetic) {
      intro.hidden = false
      timer = window.setTimeout(finishIntro, 1270)
    }
    target.getAnimations().forEach(animation=>animation.cancel())
    target.animate([
      { opacity:0, transform:changeScene
        ? 'translate3d(0,'+direction*12+'%,-360px) rotateX('+direction*10+'deg)'
        : 'translate3d('+direction*32+'%,0,-220px) rotateY('+direction*18+'deg)' },
      { opacity:1, transform:'none' }
    ], {duration:550, delay:kinetic?1110:0, fill:'backwards', easing:'cubic-bezier(.16,1,.3,1)'})
  }
  scene = index
  project = item
  scenes.forEach((node,i)=>node.inert = i!==scene)
  projects.forEach((node,i)=>node.inert = i!==project)
  select(steps,scene)
  select(tabs,project)
  now.textContent = scene===1 ? '0'+(project+1)+' / 0'+projects.length : steps[scene].dataset.name!
  arrows[0].disabled = position === 0
  arrows[1].disabled = position === end
  const hash = contact ? '#contacto' : scene===1 ? tabs[project].hash : steps[scene].hash
  if (!initial) history.replaceState(null,'',location.pathname+location.search+hash)
  document.querySelectorAll<HTMLAnchorElement>('.language a').forEach(link=>link.hash=hash)
  if (focus) {
    const active = scene===1 ? projects[project] : scenes[scene]
    active.querySelector<HTMLElement>(contact?'footer h2':'h1,h2')!.focus({preventScroll:true})
  }
}

function navigate(hash: string, initial = false) {
  const i = tabs.findIndex(tab=>tab.hash===hash)
  const contact = hash==='#contacto'
  const pos = i>=0 ? i+1 : hash==='#proyectos' ? 1 : contact || hash==='#trayectoria' ? end : 0
  show(pos,!initial,initial,contact)
}

function advance(delta: number, horizontal = false, focus = false) {
  if (!intro.hidden) {
    finishIntro()
    scenes[scene].getAnimations().forEach(a=>a.finish())
    return
  }
  const current = scene===0 ? 0 : scene===2 ? end : project+1
  const next = current+delta
  if (horizontal && scene===1 && (next===0 || next===end)) show(next===0 ? end-1 : 1,focus)
  else if (next>=0 && next<=end) show(next,focus)
}

navigate(location.hash,true)
window.addEventListener('hashchange',()=>navigate(location.hash))
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach(link=>{
  if(link.hash==='#main') return
  link.addEventListener('click',e=>{
    if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(link.hash)
  })
})
arrows.forEach(button=>button.addEventListener('click',()=>advance(Number(button.dataset.step),false,true)))
window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLVideoElement || e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.defaultPrevented) return
  const keys: Record<string,number> = {ArrowLeft:-1, ArrowUp:-1, ArrowRight:1, ArrowDown:1}
  if (keys[e.key]) {
    e.preventDefault()
    advance(keys[e.key],e.key==='ArrowLeft'||e.key==='ArrowRight',true)
  }
})

// Consume la inercia del trackpad hasta que termine el gesto.
let last = 0, sum = 0, consumed = false
window.addEventListener('wheel',e=>{
  if (e.ctrlKey || e.metaKey) return
  e.preventDefault()
  const horizontal = Math.abs(e.deltaX)>Math.abs(e.deltaY)
  const delta = (horizontal ? e.deltaX : e.deltaY)*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
  if (e.timeStamp-last>155 || delta*sum<0) {sum=0; consumed=false}
  last = e.timeStamp
  if (consumed || !intro.hidden) return
  sum += delta
  if (Math.abs(sum)>=30) {
    consumed = true
    advance(Math.sign(sum),horizontal)
  }
},{passive:false})

let start: Touch | undefined
window.addEventListener('touchstart',e=>{start=e.touches.length===1 ? e.touches[0] : undefined},{passive:true})
window.addEventListener('touchcancel',()=>{start=undefined})
window.addEventListener('touchend',e=>{
  if (!start) return
  const dx=start.clientX-e.changedTouches[0].clientX
  const dy=start.clientY-e.changedTouches[0].clientY
  start=undefined
  const horizontal=Math.abs(dx)>Math.abs(dy)
  const distance=horizontal ? dx : dy
  if (Math.abs(distance)>44) advance(Math.sign(distance),horizontal)
},{passive:true})
