for (const media of document.querySelectorAll<HTMLImageElement | HTMLVideoElement>('.skeleton')) {
  const ready = () => media.classList.remove('skeleton')
  media.addEventListener('error',ready,{once:true})
  if (media instanceof HTMLImageElement) {
    if (media.complete) ready()
    else media.addEventListener('load',ready,{once:true})
  } else {
    if (media.readyState>=2) ready()
    else media.addEventListener('loadeddata',ready,{once:true})
  }
}
