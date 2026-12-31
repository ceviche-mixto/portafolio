import { animate, paused, onMotionChange } from './motion'
import { skyLayer } from './cosmos'
import { journey } from './stageScenes'
import { lettering } from './lettering'
import { world } from './world'

const {sin,cos,PI} = Math
const tau = PI * 2
const mix = (a:number,b:number,t:number) => a+(b-a)*t
const clamp = (x:number) => Math.max(0,Math.min(1,x))
const smooth = (x:number) => clamp(x)**2 * (3-2*clamp(x))
const inks = ['#5445aa','#7364d8','#9985ff','#b69aff','#c9acfa','#edb1c3','#ffa67b','#ffc69b','#ffe1ba','#fff9f1']
const ramp = '.:+x*%#8@&'

// Las superficies comparten coordenadas (u,v) para que cada punto viaje entre ellas.
function surfaces(rows:number,cols:number) {
  const knot = new Float32Array(rows*cols*4)
  const ring = new Float32Array(knot.length)
  const clifford = new Float32Array(knot.length)
  const shell = new Float32Array(knot.length)
  const flower = new Float32Array(knot.length)
  const ribbon = new Float32Array(knot.length)
  const loop = new Float32Array(knot.length)
  for (let i=0;i<rows;i++) {
    const u=i*tau/rows
    const tx=cos(u)+4*cos(2*u),ty=-sin(u)+4*sin(2*u),tz=-3.3*cos(3*u)
    const length=Math.hypot(tx,ty,tz),xy=Math.hypot(tx,ty)
    for (let j=0;j<cols;j++) {
      const v=j*tau/cols,k=(i*cols+j)*4
      const a=.57*cos(v),b=.57*sin(v)
      knot[k]=(sin(u)+2*sin(2*u) + (-ty*a-tx*tz*b/length)/xy)/3.45
      knot[k+1]=(cos(u)-2*cos(2*u) + (tx*a-ty*tz*b/length)/xy)/3.45
      knot[k+2]=(-1.1*sin(3*u)+xy*b/length)/3.45
      knot[k+3]=.28*cos(3*u)+.06*sin(v)
      const r=.68+.29*cos(v)
      ring.set([r*cos(u),r*sin(u),.29*sin(v),.45*sin(2*u)],k)
      clifford.set([.69*cos(u),.69*sin(u),.69*cos(v),.69*sin(v)],k)
      const petal=.58+.17*cos(5*u)+.19*cos(v)
      flower.set([petal*cos(u),petal*sin(u),.18*sin(v)+.24*sin(5*u),.3*cos(v)],k)
      const belt=.83*cos(v)
      shell.set([belt*cos(u),.83*sin(v),belt*sin(u),.14*cos(7*v+u)],k)
      const band=.66+.29*cos(v)*cos(u)
      ribbon.set([band*cos(u),band*sin(u),.41*cos(v)*sin(u)+.08*sin(v),.3*sin(2*u)],k)
      const twist=.66+.31*cos(v)*cos(3*u)
      loop.set([twist*cos(u),twist*sin(u),.32*cos(v)*sin(3*u)+.12*sin(v),.55*cos(3*u)],k)
    }
  }
  return [knot,ring,clifford,loop,flower,shell,ribbon,clifford]
}

export function ascii(canvas:HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const root = document.documentElement
  const hero = document.querySelector<HTMLElement>('.hero')!
  const sky = document.querySelector<HTMLElement>('.sky')!
  const portrait = document.querySelector<HTMLElement>('.portrait')!
  const name = lettering()
  const mobile = innerWidth<=800
  const shapes = surfaces(mobile?216:352,mobile?56:88)
  const layer = document.createElement('canvas')
  const buffer = layer.getContext('2d',{willReadFrequently:true})!
  let frame:ImageData, pixels:Uint32Array
  let glyphs:{offsets:number[],colors:number[]}[]=[]
  let ratio=1,edge=0

  // Rasterizar cada signo una vez evita miles de drawImage por cuadro.
  function prepareGlyphs() {
    const w=Math.round(step*ratio),h=Math.round(w*1.5)
    edge=Math.ceil(radius*3*ratio)
    layer.width=layer.height=edge
    frame=buffer.createImageData(edge,edge)
    pixels=new Uint32Array(frame.data.buffer)
    const stamp=document.createElement('canvas')
    stamp.width=w
    stamp.height=h
    const brush=stamp.getContext('2d',{willReadFrequently:true})!
    brush.font='bold '+h+'px monospace'
    brush.textAlign='center'
    glyphs=inks.map((ink,i)=>{
      brush.clearRect(0,0,w,h)
      brush.fillStyle=ink
      brush.fillText(ramp[i],w/2,h*.8,w)
      const data=new Uint32Array(brush.getImageData(0,0,w,h).data.buffer)
      const offsets:number[]=[],colors:number[]=[]
      for(let j=0;j<data.length;j++) {
        if (data[j]>>>24 < 12) continue
        offsets.push(Math.floor(j/w)*edge+j%w)
        colors.push(data[j])
      }
      return {offsets,colors}
    })
  }
  let width=0,height=0,radius=0,homeX=0,homeY=0,diskY=0,step=0,columns=0,rows=0
  let depth = new Float32Array()
  let x=0,y=0,mx=0,my=0,hover=0,power=0,time=0
  const paintSky=skyLayer()
  let position=journey, last=0
  let opening = root.classList.contains('entering')
  let start = 0
  function skip() {
    opening = false
    root.classList.remove('entering','performing')
    document.removeEventListener('finish-intro',skip)
    sky.style.removeProperty('--dawn')
    window.removeEventListener('keydown',skip)
    window.removeEventListener('pointerdown',skip)
    window.removeEventListener('scroll',skip)
  }
  if (opening) {
    document.addEventListener('finish-intro',skip)
    // El monograma espera a que estén las texturas sin bloquear la navegación.
    const images=[...hero.querySelectorAll('img')].map(img=>img.decode())
    Promise.race([
      Promise.allSettled([document.fonts.ready,...images]),
      new Promise(resolve=>setTimeout(resolve,900))
    ]).then(()=>{
      if (!opening || !root.classList.contains('entering')) return skip()
      start=performance.now()
      root.classList.add('performing')
    })
    window.addEventListener('keydown',skip)
    window.addEventListener('pointerdown',skip)
    window.addEventListener('scroll',skip)
  }

  function draw(t:number) {
    if (!ctx || !radius) return
    // Con el planeta en reposo, a las estrellas les basta media cadencia.
    if (world.calm && t>last && t-last<.03) return
    time=t
    const elapsed=start ? (performance.now()-start)/1000 : 0
    if (opening && (paused() || elapsed>=3.72)) skip()
    const reveal=opening ? smooth((elapsed-.68)/1.3) : 1
    const distance=scrollY/height
    const turn=paused()?0:smooth(distance/.36)
    name.paint(t,opening?elapsed:4,turn)
    // La cara permanece limpia durante el guiño y el nudo solo entra
    // después de que el personaje ha dejado libre el centro de la escena.
    const volume=paused()?Number(journey>.55):smooth((distance-.54)/.54)
    const elapsedFrame=Math.min(.065,t-last)
    last=t
    // El giro responde al tiempo, no al número de eventos de rueda. Evita
    // recorrer todas las figuras de golpe al saltar varias anclas.
    const diff=journey-position
    const limit=elapsedFrame*(1.65+Math.max(0,Math.abs(diff)-1)*3.5)
    const stepScene=diff*(1-Math.exp(-elapsedFrame*6.2))
    position=paused()?Math.round(journey):position+Math.max(-limit,Math.min(limit,stepScene))
    const scene=Math.min(shapes.length-1,position)
    const away=smooth(scene*1.75)
    const i=Math.floor(scene), fraction=mix(scene-i,smooth(scene-i),.55)
    const from=shapes[i],to=shapes[Math.min(i+1,shapes.length-1)]
    const swing=sin(PI*scene)
    const targetX=scene<1 ? .5+.29*cos(tau*scene) : .5-.29*cos(PI*scene)
    const cx=mix(homeX,width*targetX,away)
    const cy=mix(homeY,height*(.32+.13*swing),away)
    const size=radius*(1-away*.23)
    const closing=smooth(scene-(shapes.length-2))
    const opacity=1-away*(.62-.1*swing*swing)-closing*.29
    x+=(mx-x)*.12
    y+=(my-y)*.12
    power+=(hover-power)*.09
    const a=.08+.28*sin(t*.24)+scene*.54+power*(x/width-.5)*.92
    const b=-.08+.24*sin(t*.29)+scene*.46+power*(y/height-.5)*.95
    const c=-.16+.22*cos(t*.32)+scene*.24
    const sa=sin(a),ca=cos(a),sb=sin(b),cb=cos(b),sc=sin(c),cc=cos(c)
    const tilt=-.48+t*.085+scene*.50-.85*(1-reveal)
    const st=sin(tilt),ct=cos(tilt)
    const sx=step/size,sy=sx*1.44
    ctx.clearRect(0,0,width,height)
    // Del fondo al frente: cielo, órbitas, sombra del volumen y glifos.
    // El mismo reloj guía el GL, el cielo de Astra y el nudo. Si se omite
    // la entrada, las tres capas aparecen a la vez en su estado final.
    const dawn=opening ? smooth((elapsed-.12)/1.55) : 1
    if (opening) sky.style.setProperty('--dawn',String(dawn))
    paintSky(ctx,width,height,t,scene,power*(x/width-.5),power*(y/height-.5),dawn,diskY,world)
    // El planeta ocupa el sitio de la escultura en los proyectos.
    const own=1-world.show
    if (own<.02) return
    ctx.save()
    ctx.translate(cx,cy)
    ctx.globalAlpha=opacity*reveal*own
    // Cada fila se proyecta a distinta profundidad. La zona central queda libre para el nombre.
    for(let n=0;n<95;n++) {
      const phase=n*2.4+t*.045
      const r=size*(.91+.53*((n*17)%53)/53)
      const px=r*cos(phase),py=r*sin(phase)*.82
      ctx.fillStyle=n%2?'#ffe2c4':'#bbabff'
      const len=(1.4+sin(n+t*1.6))*(n%23===0?4:1)
      ctx.fillRect(px-len/2,py,len,1)
      ctx.fillRect(px,py-len/2,1,len)
    }
    for (let n=0;n<2;n++) {
      const orbit=1.39+n*.07
      ctx.save()
      ctx.rotate(-.52+n*.32+.17*sin(t*.24)+scene*.7)
      ctx.scale(size,size)
      ctx.strokeStyle=n?'#b7a1ff52':'#ffcfac80'
      ctx.lineWidth=.8/size
      ctx.beginPath()
      ctx.ellipse(0,0,orbit,n?.68:.52,0,0,tau)
      ctx.stroke()
      const phase=t*.29+PI*n-.38
      ctx.translate(orbit*cos(phase),(n?.68:.52)*sin(phase))
      ctx.fillStyle=n?'#d6c9ff':'#ffdab3'
      ctx.rotate(.78)
      ctx.fillRect(-.015,-.015,.03,.03)
      ctx.restore()
    }
    const glow=ctx.createRadialGradient(0,0,0,0,0,size*1.3)
    glow.addColorStop(0,'#221741dc')
    glow.addColorStop(.59,'#32215e99')
    glow.addColorStop(1,'#3922a000')
    ctx.fillStyle=glow
    ctx.fillRect(-size*1.3,-size*1.3,size*2.6,size*2.6)
    if(!volume) {ctx.restore();return}
    ctx.globalAlpha=opacity*volume*own
    depth.fill(-10)
    // Rotaciones XW, YZ y XZ. Dos perspectivas sucesivas, 4D a 3D y 3D a pantalla.
    for(let k=0;k<from.length;k+=4) {
      const u=mix(from[k],to[k],fraction),v=mix(from[k+1],to[k+1],fraction)
      const z=mix(from[k+2],to[k+2],fraction),q=mix(from[k+3],to[k+3],fraction)
      const xx=u*ca-q*sa, ww=u*sa+q*ca
      const yy=v*cb-z*sb, zz=v*sb+z*cb
      const d=zz*cc-xx*sc
      const scale=1/(1-ww*.34-d*.22)
      const px=(xx*cc+zz*sc)*scale, py=yy*scale
      const col=Math.round((px*ct-py*st)/sx+columns/2)
      const row=Math.round((py*ct+px*st)/sy+rows/2)
      if(col<1 || row<1 || col>=columns-1 || row>=rows-1) continue
      const index=row*columns+col
      depth[index]=Math.max(depth[index],d+ww*.48)
    }

    // Un único búfer limitado al volumen visible evita miles de llamadas al lienzo por cuadro.
    pixels.fill(0)
    for(let k=columns;k<depth.length-columns;k++) {
      const z=depth[k]
      if(z===-10) continue
      const dx=(depth[k+1]-depth[k-1])/(2*sx)
      const dy=(depth[k+columns]-depth[k-columns])/(2*sy)
      const light=(dx*.45+dy*.74+.5)/Math.sqrt(1+dx*dx+dy*dy)
      let px=(k%columns-columns/2)*step
      let py=(Math.floor(k/columns)-rows/2)*step*1.44
      let ink=2.4+5*z+light*4.65+.45*sin(16*z+t)
      if (power>.01) {
        const rx=px+cx-x,ry=py+cy-y
        const wave=power*clamp(1-(rx*rx+ry*ry)/(size*size*.24))**2
        px+=wave*(rx*.42-ry*.65)
        py+=wave*(ry*.42+rx*.65)
        ink+=wave*4
      }
      const shade=Math.max(0,Math.min(9,Math.round(ink)))
      const col=Math.round(edge/2+(px-step*.5)*ratio)
      const row=Math.round(edge/2+(py-step*.75)*ratio)
      if (col<0 || col>=edge-step*ratio-1 || row<0 || row>=edge-2*step*ratio) continue
      const base=row*edge+col
      const {offsets,colors}=glyphs[shade]
      for(let j=0;j<offsets.length;j++) pixels[base+offsets[j]]=colors[j]
    }
    buffer.putImageData(frame,0,0)
    const side=edge/ratio
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(layer,-side/2,-side/2,side,side)
    ctx.restore()
  }

  function resize() {
    width=canvas.clientWidth
    height=canvas.clientHeight
    name.measure()
    homeX=width*.5
    homeY=hero.offsetTop+portrait.offsetTop+portrait.offsetHeight*.47
    diskY=homeY-portrait.offsetHeight*(width<=800?.42:.28)
    radius=Math.min(width*(width<=800?.37:.215),height*.31,340)
    step=Math.max(width<=800?3.6:4.3,radius*.022)
    ratio=Math.min(devicePixelRatio,2)
    prepareGlyphs()
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    ctx!.setTransform(ratio,0,0,ratio,0,0)
    columns=2*Math.ceil(radius*1.45/step)+2
    rows=2*Math.ceil(columns/2.88)
    depth=new Float32Array(columns*rows)
    draw(time)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  observer.observe(portrait)
  observer.observe(hero)
  document.fonts.ready.then(resize)
  window.addEventListener('pointermove',e=>{
    if(paused()) return
    mx=e.clientX
    my=e.clientY
    hover=1
  })
  document.addEventListener('pointerleave',()=>{hover=0})
  window.addEventListener('pointerup',e=>{if(e.pointerType==='touch') hover=0})
  window.addEventListener('pointercancel',()=>{hover=0})
  onMotionChange(()=>{hover=power=0;draw(time)})
  document.addEventListener('scene-jump',()=>{
    position=journey
    draw(time)
  })
  let stoppedAt = -1
  window.addEventListener('scroll',()=>{
    if(paused() && stoppedAt!==Math.round(journey)) {
      stoppedAt=Math.round(journey)
      draw(time)
    }
  },{passive:true})
  animate(canvas,draw)
}
