import {paused,onMotionChange} from './motion'

const lightbox = document.querySelector<HTMLDialogElement>('.lightbox')!
const viewport = lightbox.querySelector<HTMLElement>('.viewport')!
const magnify = lightbox.querySelector<HTMLButtonElement>('.magnify')!
const enlarged = new Image()
viewport.append(enlarged)
function zoom(active:boolean) {
  viewport.classList.toggle('zoom',active)
  magnify.textContent = (active ? magnify.dataset.fit : magnify.dataset.zoom)!
  viewport.scrollLeft = (viewport.scrollWidth-viewport.clientWidth)/2
  viewport.scrollTop = 0
}
magnify.addEventListener('click',()=>zoom(!viewport.classList.contains('zoom')))
enlarged.addEventListener('click',()=>magnify.click())
for (const trigger of document.querySelectorAll<HTMLButtonElement>('.zoomable')) {
  const image = trigger.querySelector('img')!
  trigger.setAttribute('aria-haspopup','dialog')
  trigger.setAttribute('aria-label',(document.documentElement.lang === 'es' ? 'Ampliar ' : 'Enlarge ') + image.alt)
  trigger.addEventListener('click', () => {
    enlarged.src = image.currentSrc || image.src
    enlarged.alt = image.alt
    lightbox.showModal()
    zoom(innerWidth<740 && image.naturalWidth>innerWidth*1.4)
  })
}
lightbox.querySelector('.dismiss')!.addEventListener('click', () => lightbox.close())
lightbox.addEventListener('click', e => {
  if (e.target === lightbox || e.target === viewport) lightbox.close()
})

for (const video of document.querySelectorAll('video')) {
  if (video.closest('.sky')) video.addEventListener('playing',()=>video.classList.add('playing'),{once:true})
  let visible = false
  let resume = true
  const sync = () => {
    const active = visible && !video.hidden && !document.hidden && !paused()
    // El póster y el cielo estático ya cubren el fondo. Evitar arrancar los
    // decodificadores de vídeo a la vez que se aleja la cámara de la boca.
    if (active && document.documentElement.dataset.arrival==='poof') {
      document.addEventListener('poof-end',sync,{once:true})
      return
    }
    if (active && video.dataset.src && !video.src) video.src = video.dataset.src
    if (!active) {
      if (video.controls && !video.autoplay && video.paused) return
      resume = !video.paused || video.readyState < 2 || video.currentTime === 0
      video.autoplay = false
      video.pause()
    } else if (!video.controls || resume) {
      video.autoplay = true
      video.play().catch(()=>{ /* El navegador puede requerir interacción. */ })
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(video)
  onMotionChange(sync)
  document.addEventListener('visibilitychange', sync)
}

for (const media of document.querySelectorAll<HTMLImageElement | HTMLVideoElement>('img.skeleton, video.skeleton')) {
  const ready = () => media.classList.remove('skeleton')
  media.addEventListener('error',ready,{once:true})
  if (media instanceof HTMLImageElement) {
    if (media.complete) ready()
    else media.addEventListener('load',ready,{once:true})
  } else {
    if (media.readyState>=2) ready()
    else media.addEventListener('loadeddata',ready)
  }
}
