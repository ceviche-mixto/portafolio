import { fine, onMotionChange, paused } from './motion'

const blocks = new Map<HTMLElement, {card: HTMLElement, depth: number}>()
let frame = 0

function schedule() {
  if (!paused() && blocks.size && !frame) frame = requestAnimationFrame(render)
}

function render() {
  frame = 0
  const height = window.innerHeight
  const targets = Array.from(blocks, ([block, state]) => {
    const rect = block.getBoundingClientRect()
    const distance = Math.max(0, rect.top - height * .56, height * .44 - rect.bottom)
    return {state, target: Math.min(1, distance / (.44 * height))}
  })
  for (const {state,target} of targets) {
    const delta = target - state.depth
    state.depth = Math.abs(delta) < .002 ? target : state.depth + delta * .17
    const depth = state.depth
    const tilt = fine.matches ? depth * 4 : 0
    state.card.style.transform = depth
      ? `translateZ(${-depth * 90}px) rotateX(${tilt}deg) scale(${1-depth*.035})` : ''
    state.card.style.setProperty('--light', String(1-depth))
    if (depth !== target) schedule()
  }
}

function reset(card: HTMLElement) {
  card.style.transform = ''
  card.style.removeProperty('--light')
}

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const block = entry.target as HTMLElement
    const card = block.querySelector('article')!
    if (entry.isIntersecting) blocks.set(block,{card, depth: 0})
    else {
      blocks.delete(block)
      reset(card)
    }
  }
  schedule()
}, {rootMargin:'15% 0px'})
document.querySelectorAll('.project-plane').forEach(block => observer.observe(block))
window.addEventListener('scroll', schedule, {passive:true})
window.addEventListener('resize', schedule)
onMotionChange(() => {
  cancelAnimationFrame(frame)
  frame = 0
  blocks.forEach(state => {
    state.depth = 0
    reset(state.card)
  })
  schedule()
})
