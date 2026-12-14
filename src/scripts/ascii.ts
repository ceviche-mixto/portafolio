import { animate, fine, paused, onMotionChange } from './motion'

const bayer = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
const colors = ['#233379','#253bd6','#325af9','#198afa','#00c9ff','#00f0ff','#a1fbff']

export function ascii(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const hero = canvas.closest('section')!
  const modes = hero.querySelectorAll<HTMLButtonElement>('[data-mode]')
  const atlas = document.createElement('canvas')
  atlas.width = 120
  atlas.height = 16 * colors.length
  const glyphs = atlas.getContext('2d')!
  glyphs.font = 'bold 14px monospace'
  colors.forEach((color, i) => {
    glyphs.fillStyle = color
    ;[...'01@%#*+=-:'].forEach((c,j) => glyphs.fillText(c, j * 12, i * 16 + 13))
  })

  let edges: number[] = []
  let mode = 'Bayer', w = 0, h = 0, t = 0
  let dx = 0, dy = 0, x = 0, y = 0, last = 0, emitted = 0
  const rings: {x:number, y:number, start:number, power:number}[] = []
  function draw(time: number) {
    t = time
    ctx.clearRect(0,0,w,h)
    const cols = edges.length - 1
    const lines = w < 600 ? 16 : 23
    const phase = time * 0.46
    let ink = -1
    const matrix = mode === 'Matrix'
    const wire = mode === 'Wireframe'
    // Cada fila se proyecta a distinta profundidad. La zona central queda libre para el nombre.
    for (let row=0; row<lines; row++) {
      const depth = row / lines
      const z = depth * depth
      const a = phase + depth * 2.6 + x * .55
      ctx.beginPath()
      ctx.strokeStyle = colors[row % 4 + 1]
      ctx.globalAlpha = wire ? .58 : .88
      for (let col=0; col<=cols; col++) {
        const u = col / cols
        const edge = edges[col]
        const v = Math.sin(7*u + a) * .105 + Math.cos(11*u - phase + depth*3) * .045
        const px = u*w
        const py = h*(.727 + z*.145 - edge*.24 + (v + y*.05)*(.36+edge))
        const light = Math.min(6, Math.max(0, Math.floor(2.6 + Math.sin(12*u-a+depth*4)*2 + edge*1.6)))
        if (wire) {
          ctx.lineTo(px,py)
          if (col%6===0) ctx.fillRect(px-1,py-1,2,2)
        } else if (matrix) {
          if ((row+col)%2) continue
          const index = (row * 3 + col + Math.floor(time*3 + u*5)) % 2
          ctx.drawImage(atlas,index*12,light*16,12,16,px,py,9,12)
        } else {
          const size = 1 + z * 2.2 + bayer[(row%4)*4 + col%4] / 9
          if (ink !== light) {
            ctx.fillStyle = colors[light]
            ink = light
          }
          ctx.fillRect(px,py,size,size)
        }
      }
      if (wire) ctx.stroke()
    }
    for (let i=0;i<cols*2;i++) {
      const px = ((i * 137.52) % w) + x*12
      const py = ((i*i*11.27 + i*91.77) % h) + Math.sin(i + phase)*8 + y*10
      ctx.globalAlpha = .26 + .16 * Math.sin(i + time)
      ctx.drawImage(atlas,(i%8+2)*12,(i%6)*16,12,16,px,py,9,12)
    }
    for (const ring of rings) {
      const age = (time-ring.start)/1.05
      if (age < 0 || age >= 1) continue
      ctx.globalAlpha = (1-age)*.72
      ctx.strokeStyle = '#00f0ff'
      ctx.beginPath()
      ctx.arc(ring.x,ring.y,age*ring.power,0,Math.PI*2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  new ResizeObserver(() => {
    const ratio = matchMedia('(pointer:coarse)').matches ? 1 : Math.min(devicePixelRatio,1.5)
    w = canvas.clientWidth
    h = canvas.clientHeight
    const cols = Math.max(1,Math.min(164,Math.ceil(w/8)))
    edges = Array.from({length:cols+1},(_,i) => Math.pow(Math.abs(i/cols*2-1),1.6))
    canvas.width = Math.round(w*ratio)
    canvas.height = Math.round(h*ratio)
    ctx.setTransform(ratio,0,0,ratio,0,0)
    draw(t)
  }).observe(canvas)
  for (const button of modes) button.addEventListener('click', () => {
    mode = button.dataset.mode!
    for (const option of modes) option.setAttribute('aria-pressed', String(option===button))
    draw(t)
  })

  function ripple(e: PointerEvent) {
    if (paused() || !w || (e.type==='pointermove' && !fine.matches)) return
    const px=e.clientX, py=e.clientY-hero.getBoundingClientRect().top
    const speed = Math.hypot(px-(dx+.5)*w,py-(dy+.5)*h) / Math.max(1,e.timeStamp-last)
    last=e.timeStamp
    dx=px/w-.5
    dy=py/h-.5
    if (e.type==='pointerdown' || (speed>.25 && t-emitted>.14)) {
      emitted=t
      if (rings.length===4) rings.shift()
      rings.push({x:px,y:py,start:t,power:e.type==='pointerdown'?240:Math.min(210,60+speed*70)})
    }
  }
  hero.addEventListener('pointermove',ripple,{passive:true})
  hero.addEventListener('pointerdown',ripple,{passive:true})
  hero.addEventListener('pointerleave',()=>{dx=dy=0})
  onMotionChange(()=>{
    rings.length=0
    dx=dy=x=y=0
    draw(t)
  })
  animate(canvas,time=>{
    x+=(dx-x)*.09
    y+=(dy-y)*.09
    draw(time)
  })
}
