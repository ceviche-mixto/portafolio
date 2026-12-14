import { animate, fine, paused, onMotionChange } from './motion'

const ramp = ' .:-=+*#%@'
const inks = ['#233366','#2c409d','#3655e8','#357dff','#00bdff','#00efff','#99fcff','#fff2da']
const logo = ['0111110011000','1100000011000','1100000011000','1101110011000','1100110011000','1100110011000','0111110011111']
const tau = Math.PI*2
const {sin,cos} = Math
type Point = [number,number,number,number]

export function ascii(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const hero = canvas.closest('section')!
  const atlas = document.createElement('canvas')
  atlas.width = 16*ramp.length
  atlas.height = 24*inks.length
  const glyphs = atlas.getContext('2d')!
  glyphs.font = 'bold 22px monospace'
  inks.forEach((color,i)=>{
    glyphs.fillStyle = color
    for(let j=1;j<ramp.length;j++) glyphs.fillText(ramp[j],j*16,i*24+19)
  })

  const cube: Point[] = Array.from({length:16},(_,n)=>[
    n&1?1:-1,n&2?1:-1,n&4?1:-1,n&8?1:-1
  ])
  const octa: Point[] = [[1,0,0,0],[-1,0,0,0],[0,1,0,0],[0,-1,0,0],[0,0,1,0],[0,0,-1,0]]
  const torus:Point[] = []
  for(let i=0;i<144;i++) {
    const u=i*tau/144
    for(let j=0;j<24;j++) {
      const v=j*tau/24
      const r=1.32+.39*cos(v)
      torus.push([r*cos(u),r*sin(u),.39*sin(v),.32*sin(3*u)])
    }
  }

  let w=0,h=0,cx=0,cy=0,radius=0,cell=0,t=0
  let mx=0,my=0,x=0,y=0,power=0,hover=0
  let rect:DOMRect
  let ratio=1, left=0, top=0
  let frame:ImageData, pixels:Uint32Array
  let sprites:{offsets:number[],colors:number[]}[]=[]
  function prepareSprites() {
    const width=Math.max(3,Math.round(cell*ratio)), height=Math.round(width*1.5)
    const stamp=document.createElement('canvas')
    stamp.width=width
    stamp.height=height
    const brush=stamp.getContext('2d',{willReadFrequently:true})!
    sprites=inks.map((_,ink)=>{
      brush.clearRect(0,0,width,height)
      brush.drawImage(atlas,(ink+2)*16,ink*24,16,24,0,0,width,height)
      const data=new Uint32Array(brush.getImageData(0,0,width,height).data.buffer)
      const offsets:number[]=[],colors:number[]=[]
      for(let i=0;i<data.length;i++) {
        if(data[i]>>>24 < 24) continue
        offsets.push(Math.floor(i/width)*frame.width+i%width)
        colors.push(data[i])
      }
      return {offsets,colors}
    })
  }
  function draw(time:number) {
    if (!ctx || !radius) return
    t=time
    pixels.fill(0)
    const a=.56+t*.29+power*(x-cx)/radius
    const b=.48+t*.19+power*(y-cy)/radius
    const c=.24+t*.23
    const sa=sin(a),ca=cos(a),sb=sin(b),cb=cos(b),sc=sin(c),cc=cos(c)
    // Rotaciones XW, YZ y XZ. Dos perspectivas sucesivas, 4D a 3D y 3D a pantalla.
    function project([u,v,z,q]:Point) {
      const xx=u*ca-q*sa, ww=u*sa+q*ca
      const yy=v*cb-z*sb, zz=v*sb+z*cb
      const depth=zz*cc-xx*sc
      const scale=3.9/(4.6-ww*.86-depth*.62)
      return {x:(xx*cc+zz*sc)*scale,y:yy*scale,z:depth+ww*.4}
    }
    function plot(px:number,py:number,light:number) {
      const dx=px-x,dy=py-y
      const d2=(dx*dx+dy*dy)/(radius*radius)
      if(power>.01 && d2<.75) {
        const wave=power*(.75-d2)**2
        const shift=wave*(.54+.38*sin(Math.sqrt(d2)*21-t*6))
        px+=dx*shift-dy*wave*.54
        py+=dy*shift+dx*wave*.54
        light+=wave*3
      }
      const ink=Math.min(7,Math.max(0,light|0))
      const col=Math.round(px*ratio)-left, row=Math.round(py*ratio)-top
      if(col<0 || col>=frame.width-16 || row<0 || row>=frame.height-24) return
      const base=row*frame.width+col
      const {offsets,colors}=sprites[ink]
      for(let i=0;i<offsets.length;i++) pixels[base+offsets[i]]=colors[i]
    }

    // Cada fila se proyecta a distinta profundidad. La zona central queda libre para el nombre.
    for(let i=0;i<220;i++) {
      const px=cx+radius*((i*1.237)%5-2.5)
      const py=cy+radius*((i*i*.0173)%4.4-2.2)
      plot(px,py+7*sin(t+i),1+sin(t*.8+i)*1.8)
    }
    const unit=radius*.84
    for (const p of torus) {
      const point=project(p)
      plot(cx+point.x*unit,cy+point.y*unit,2.55+point.z*2+1.25*p[2])
    }
    function wire(points:Point[],ox:number,oy:number,scale:number) {
      const vertices=points.map(project)
      for(let i=0;i<vertices.length;i++) {
        for(let j=0;j<i;j++) {
          const bit=i^j
          if(points===cube ? bit & (bit-1) : (i>>1)===(j>>1)) continue
          const p=vertices[i],q=vertices[j]
          const steps=Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)*scale/(cell*.88))
          for(let k=0;k<steps;k++) {
            const u=k/steps
            plot(ox+(p.x+(q.x-p.x)*u)*scale,oy+(p.y+(q.y-p.y)*u)*scale,
              5+(p.z+(q.z-p.z)*u)*1.3)
          }
        }
      }
    }
    wire(cube,cx,cy,radius*.77)
    wire(octa,cx+radius*1.4,cy-radius*(1.02+.12*sin(t)),radius*.28)
    wire(octa,cx-radius*1.32,cy+radius*(1.15+.1*cos(t)),radius*.2)
    ctx.putImageData(frame,left,top)
    const s=Math.max(4,radius*.047)
    const shade=ctx.createRadialGradient(cx,cy,0,cx,cy,s*12)
    shade.addColorStop(0,'#0b0d12')
    shade.addColorStop(.59,'#0b0d12ed')
    shade.addColorStop(1,'#0b0d1200')
    ctx.fillStyle=shade
    ctx.fillRect(cx-12*s,cy-12*s,24*s,24*s)
    logo.forEach((row,j)=>{
      for(let i=0;i<row.length;i++) if(row[i]==='1') {
        ctx!.drawImage(atlas,9*16,7*24,16,24,cx+(i-6.5)*s,cy+(j-3.5)*s*1.15,s,s*1.4)
      }
    })
    ctx.fillStyle='#f4f1ea'
    ctx.font='bold '+Math.max(10,s*1.38)+'px monospace'
    ctx.textAlign='center'
    ctx.fillText('ceviche-mixto',cx,cy+s*6.6)
  }

  function resize() {
    rect=canvas.getBoundingClientRect()
    w=canvas.clientWidth
    h=canvas.clientHeight
    const portrait=w<=740 && innerHeight>550
    const region=portrait ? Math.max(1,h-hero.querySelector('.identity')!.clientHeight) : h
    cx=w*(portrait?.5:.724)
    cy=region*.49
    radius=Math.min(w*(portrait?.245:.138),region*.252)
    cell=Math.min(9,Math.max(3,radius*.049))
    ratio=Math.min(devicePixelRatio,portrait?2:1.5)
    canvas.width=Math.round(w*ratio)
    canvas.height=Math.round(h*ratio)
    ctx!.setTransform(ratio,0,0,ratio,0,0)
    // Un único búfer limitado al volumen visible evita miles de llamadas al lienzo por cuadro.
    const edge=Math.ceil(radius*4.6*ratio)
    left=Math.round(cx*ratio-edge/2)
    top=Math.round(cy*ratio-edge/2)
    frame=ctx!.createImageData(edge,edge)
    pixels=new Uint32Array(frame.data.buffer)
    prepareSprites()
    draw(t)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  observer.observe(hero.querySelector('.identity')!)
  hero.addEventListener('pointermove',e=>{
    if(paused() || !fine.matches) return
    mx=e.clientX-rect.left
    my=e.clientY-rect.top
    hover=1
  })
  hero.addEventListener('pointerleave',()=>{hover=0})
  onMotionChange(()=>{hover=power=0;draw(t)})
  animate(canvas,time=>{
    x+=(mx-x)*.12
    y+=(my-y)*.12
    power+=(hover-power)*.08
    draw(time)
  })
}
