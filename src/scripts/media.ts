import {paused,onMotionChange} from './motion'

for (const video of document.querySelectorAll<HTMLVideoElement>('video')) {
  const scene=video.closest('.scene')
  const sync = () => {
    const active=!video.hidden && !video.closest('[inert]') && !document.hidden
    if (active && video.dataset.src && !video.src) video.src=video.dataset.src
    video.autoplay=active && !paused()
    if (!video.autoplay) video.pause()
    else video.play().catch(()=>{ /* El navegador puede requerir interacción. */ })
  }
  if (scene) {
    const observer=new MutationObserver(sync)
    observer.observe(scene,{attributes:true,attributeFilter:['inert']})
    observer.observe(video.closest('article')!,{attributes:true,attributeFilter:['inert']})
    observer.observe(video,{attributes:true,attributeFilter:['hidden']})
  }
  onMotionChange(sync)
  sync()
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
