import {fine, paused, onMotionChange} from './motion'

for (const button of document.querySelectorAll<HTMLElement>('.button')) {
  const reset = () => {
    button.style.translate = ''
    button.style.removeProperty('--shine')
  }
  button.addEventListener('pointermove',e=>{
    if (!fine.matches || paused()) return
    const rect=button.getBoundingClientRect()
    const x=e.clientX-rect.left
    const y=e.clientY-rect.top
    button.style.translate = (x-rect.width/2)*.09+'px '+(y-rect.height/2)*.18+'px'
    button.style.setProperty('--shine',x+'px '+y+'px')
  })
  button.addEventListener('pointerleave',reset)
  onMotionChange(reset)
}

const links = document.querySelectorAll<HTMLAnchorElement>('[data-preview]')
if (links.length) {
  const preview = new Image()
  preview.alt = ''
  preview.className = 'hover-preview'
  document.body.append(preview)
  const hide = () => preview.classList.remove('visible')
  onMotionChange(hide)
  for (const link of links) {
    link.addEventListener('pointermove',event=>{
      if (!fine.matches || paused() || innerWidth<760) return
      if (preview.getAttribute('src')!==link.dataset.preview) preview.src=link.dataset.preview!
      const x = event.clientX + 312 < innerWidth ? event.clientX+24 : event.clientX-304
      const y = Math.min(innerHeight-196,Math.max(16,event.clientY-90))
      preview.style.translate = x+'px '+y+'px'
      preview.classList.add('visible')
    })
    link.addEventListener('pointerleave',hide)
    link.addEventListener('click',hide)
  }
}
