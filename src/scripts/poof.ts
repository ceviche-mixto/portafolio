// La cámara apunta al interior de la boca, sobre la lengua.
const face = new Image()
face.decoding='async'
face.src='/images/brand/giancarlo.webp'
const ink='#090918'
export const poofDuration={out:1200,in:1500}
const {sin,cos,PI} = Math
const tau=2*PI
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function ease(t:number) {
  const p=Math.max(0,Math.min(1,t))
  return p*p*(3-2*p)
}

// La boca ya está abierta en la foto. Conservar la cara completa en una
// sola textura también evita una costura en el primer plano.
function cutout() {
  const piece=document.createElement('canvas')
  piece.width=860
  piece.height=560
  const c=piece.getContext('2d')!
  c.clip(new Path2D('M0 0H860V344Q645 365 618 361L608 359Q612 440 551 513Q503 579 411 532C348 501 302 462 301 448H0Z'))
  c.drawImage(face,0,0,860,860)
  return piece
}

let head:HTMLCanvasElement | undefined

// Curvas lobuladas con un pequeño reborde de luz y sombra de tinta.
function makeCloud() {
  const puff=document.createElement('canvas')
  puff.width=puff.height=360
  const c=puff.getContext('2d')!
  c.translate(180,180)
  c.scale(144,144)
  c.beginPath()
  c.moveTo(-.91,-.21)
  c.bezierCurveTo(-1.01,-.7,-.47,-1,-.13,-.75)
  c.bezierCurveTo(.22,-1.23,.91,-.86,.81,-.44)
  c.bezierCurveTo(1.34,-.21,1.1,.51,.67,.52)
  c.bezierCurveTo(.5,1,.05,1.05,-.28,.75)
  c.bezierCurveTo(-.7,.99,-1.25,.53,-.97,.18)
  c.quadraticCurveTo(-1.19,-.11,-.91,-.21)
  c.closePath()
  c.fillStyle='#c8bbfa'
  c.fill()
  c.lineWidth=.041
  c.strokeStyle='#352854'
  c.stroke()
  c.clip()
  c.fillStyle='#fff5eb'
  c.beginPath()
  c.arc(-.14,-.4,1.08,0,tau)
  c.fill()
  c.strokeStyle='#f3c7a4'
  c.beginPath()
  c.arc(.31,-.22,.36,PI*1.24,PI*1.88)
  c.stroke()
  return puff
}

let cloud:HTMLCanvasElement | undefined
function burst(c:CanvasRenderingContext2D,t:number,front:boolean,arriving:boolean) {
  if(t<=0 || t>=1) return
  cloud??=makeCloud()
  // Al despedirse, las nubes rodean la cara, la tapan y solo entonces
  // se dispersan. En la aparición nacen en el centro y se abren hacia fuera.
  const spread=arriving?ease((t-.52)/.48):ease((t+.07)/.91)
  const gather=arriving?1-ease((t-.13)/.46):0
  const loft=arriving?spread:t*t
  c.save()
  c.globalAlpha=1-ease((t-.71)/.29)
  const dissipate=ease((t-(arriving?.52:.31))/(arriving?.48:.69))
  for(let i=0;i<12;i++) {
    const angle=tau*(i/12+.03*sin(i*14))
    const offset=sin(i*4)
    const appear=ease((t-.035*(1+offset))/(arriving?.32:.21))
    const r=(front?116:165)*(1+.22*offset)*appear*(1-dissipate)
    if(r<.5) continue
    const distance=(40+gather*305+spread*(front?368:303))*(1+.17*cos(i*33))
    c.save()
    c.translate(cos(angle)*distance,sin(angle)*distance*.89-loft*56)
    c.rotate(angle*.4+t*(i%2?-1:1))
    c.drawImage(cloud,-1.25*r,-1.25*r,2.5*r,2.5*r)
    c.restore()
  }
  if(front) {
    for(let i=0;i<16;i++) {
      const angle=(i+.37)*tau/16
      const r=(463+sin(i*37)*95)*(arriving?.57+.43*spread:ease(t/.85))
      const size=(14+10*sin(i*15))*ease(t/.24)*(1-ease((t-.52)/.48))
      c.save()
      c.translate(cos(angle)*r,sin(angle)*r*.87)
      c.rotate(t*2+angle)
      c.fillStyle=i%2?'#ffbb84':'#fff3d4'
      c.beginPath()
      c.moveTo(-size,0)
      for(let j=0;j<4;j++) {
        c.quadraticCurveTo(0,0,0,-size)
        c.rotate(PI*.5)
      }
      c.fill()
      c.restore()
    }
  }
  c.restore()
}

export function magic(canvas:HTMLCanvasElement) {
  const c=canvas.getContext('2d')!
  const width=innerWidth,height=innerHeight
  const dpr=Math.min(1.4,devicePixelRatio,Math.sqrt(1600000/(width*height)))
  canvas.width=Math.round(width*dpr)
  canvas.height=Math.round(height*dpr)
  const base=Math.min(width*.72,height*.58,480)/610
  const closeUp=Math.max(width/144,height/74)
  return (ms:number,arriving:boolean)=>{
    // El acercamiento arranca al asentarse el rebote. Al volver, mantener
    // el ritmo original del alejamiento y de la despedida entre nubes.
    const fromCut=arriving?ms:poofDuration.out-ms
    const travel=fromCut/(arriving?660:600)
    const zoom=1-ease(travel)
    const focus=1-ease((travel-.45)/.68)
    const puff=arriving?(ms-800)/(poofDuration.in-800):ms/720
    const presence=arriving?1-ease((ms-820)/380):ease((ms-50)/400)
    const settle=sin(PI*ease((ms-300)/300))*.055
    const scale=base*(.22+.78*presence+(arriving?0:settle))*(closeUp/base)**zoom
    const tilt=arriving?.13+.15*(1-presence):-.19+.32*ease(ms/560)
    c.setTransform(dpr,0,0,dpr,0,0)
    c.fillStyle=ink
    if(zoom===1) {
      c.fillRect(0,0,width,height)
      return
    }
    c.clearRect(0,0,width,height)
    c.globalAlpha=.74*(arriving?1-ease((ms-760)/740):ease(ms/440))
    c.fillRect(0,0,width,height)
    c.globalAlpha=1
    c.translate(width*.5,height*.5)
    c.save()
    c.scale(base,base)
    burst(c,puff,false,arriving)
    c.restore()
    if(face.complete && face.naturalWidth && presence>0) {
      c.save()
      c.globalAlpha=ease(presence*2)
      c.scale(scale,scale)
      c.rotate(mix(tilt,.31,focus))
      c.translate(-mix(426,455,focus),-mix(273,424,focus))
      head??=cutout()
      c.drawImage(head,100,0,611,560,100,0,611,560)
      c.restore()
    }
    c.save()
    c.scale(base,base)
    burst(c,puff,true,arriving)
    c.restore()
    // El último plano es completamente opaco en ambos documentos.
    c.setTransform(dpr,0,0,dpr,0,0)
    c.globalAlpha=ease((zoom-.76)/.24)
    c.fillRect(0,0,width,height)
    c.globalAlpha=1
  }
}
