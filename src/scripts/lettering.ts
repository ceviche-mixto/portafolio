import { onMotionChange, paused } from './motion'

// Las iniciales del isotipo y la firma comparten los mismos signos.
// La máscara se reconstruye sólo al cargar las fuentes o cambiar el encuadre.
const logo = ['0111110011000','1100000011000','1100000011000','1101110011000','1100110011000','1100110011000','0111110011111']
const colors = ['#947bea','#cdb0ff','#eeafa8','#ffa77b','#ffbf96','#ffdbba','#ffedda','#fffaf5','#ffffff']
const symbols = ':+x%#8@&'
const {sin,cos,round} = Math
const smooth = (x:number) => {
  const f = Math.max(0, Math.min(1,x))
  return f*f*(3-2*f)
}

type Point = {
  x:number, y:number, u:number, v:number,
  sx:number, sy:number, shade:number, initial:boolean, seed:number,
  axis:number, depth:number
}

export function lettering() {
  const canvas = document.querySelector<HTMLCanvasElement>('.lettering')!
  const title = canvas.parentElement!
  const ctx = canvas.getContext('2d')
  const atlas = document.createElement('canvas')
  const brush = atlas.getContext('2d')!
  const mask = document.createElement('canvas')
  const pen = mask.getContext('2d',{willReadFrequently:true})!
  const points:Point[] = []
  let w=0,h=0,dx=0,dy=0,size=0,block=0
  let last=-1,blank=false
  let scale=1,left=0,top=0
  let mouseX=0,mouseY=0,x0=0,y0=0,force=0,tracking=false,previous=0

  // El lienzo ocupa toda la portada. Sólo la caja del nombre atrae el puntero.
  function follow(event:PointerEvent) {
    if(!event.isPrimary || paused()) return
    mouseX=(event.pageX-left)*scale
    mouseY=(event.pageY-top)*scale
    if(!force) {x0=mouseX; y0=mouseY}
    tracking=true
  }
  function release() {tracking=false}
  title.addEventListener('pointermove',follow)
  title.addEventListener('pointerdown',follow)
  title.addEventListener('pointerleave',release)
  title.addEventListener('pointercancel',release)
  title.addEventListener('pointerup',e=>{if(e.pointerType==='touch') release()})
  window.addEventListener('blur',release)
  document.addEventListener('finish-intro',release)
  onMotionChange(()=>{release();force=0;last=-1})

  function measure() {
    if (!ctx || !canvas.clientWidth) return
    const area=canvas.getBoundingClientRect()
    scale=Math.min(2,devicePixelRatio)
    left=area.left+scrollX
    top=area.top+scrollY
    tracking=false
    force=0
    w=canvas.width=round(area.width*scale)
    h=canvas.height=round(area.height*scale)
    size=parseFloat(getComputedStyle(title).fontSize)*scale
    dx=Math.max(3,round(Math.min(5*scale,size/34)))
    dy=round(dx*1.37)
    atlas.width=dx*symbols.length
    atlas.height=dy*colors.length
    brush.font='bold '+dy+'px monospace'
    brush.textAlign='center'
    brush.textBaseline='middle'
    colors.forEach((color,row)=>{
      brush.fillStyle=color
      for(let j=0;j<symbols.length;j++) brush.fillText(symbols[j],(j+.5)*dx,(row+.52)*dy,dx)
    })
    points.length=0
    block=Math.max(4*scale,Math.min(w*.029,h*.036,21*scale))
    for(const [word,element] of [...title.querySelectorAll<HTMLElement>(':scope > span,:scope > em')].entries()) {
      const r=element.getBoundingClientRect()
      const text=element.textContent!.trim().replace(/\.$/,'')
      const pad=round(size*.18)
      mask.width=round(r.width*scale)+2*pad
      mask.height=round(size)+2*pad
      pen.font=word ? 'italic 500 '+size+'px Bodoni,serif' : '650 '+size+'px Manrope,sans-serif'
      pen.letterSpacing=(-.04*size)+'px'
      const bounds=pen.measureText(text)
      const cap=pen.measureText(text[0])
      const baseline=pad+round((size+bounds.actualBoundingBoxAscent-bounds.actualBoundingBoxDescent)*.5)
      pen.lineWidth=word?Math.max(dx*1.02,size*.032):Math.max(dx*.46,size*.018)
      pen.lineJoin='round'
      pen.fillText(text,pad,baseline)
      pen.strokeText(text,pad,baseline)
      if (word) {
        pen.fillStyle='red'
        pen.fillRect(pad+bounds.width+size*.045,baseline-size*.106,size*.106,size*.106)
      }
      const stride=mask.width
      const data=pen.getImageData(0,0,stride,mask.height).data
      const axis=(r.top-area.top+r.height*.5)*scale
      const cells=logo.flatMap((line,y)=>[...line].flatMap((bit,x)=>
        bit==='1' && (x>=8)===!!word ? [[x-6,y-3]] : []))
      let count=0
      const initials:Point[]=[]
      for(let j=dy;j<mask.height-dy;j+=dy) for(let i=dx;i<stride-dx;i+=dx) {
        const index=4*(j*stride+i)
        if(data[index+3]<80) continue
        const x=round((r.left-area.left)*scale)+i-pad
        const y=round((r.top-area.top)*scale+(r.height*scale-size)*.5)+j-pad
        const u=(i-pad)/(r.width*scale)
        const v=(j-baseline)/size
        const initial=i-pad<cap.width+size*.03
        const seed=(points.length*.61803398875)%1
        // Un reparto de baja discrepancia llena las celdas de cada inicial por separado.
        const [gx,gy]=cells[count%cells.length]
        const n=1+Math.floor(count/cells.length)
        const sx=w*.5+block*(gx+(n*.754877666)%1-.5)
        const sy=h*.5+block*(gy+(n*.569840291)%1-.5)
        if(initial) count++
        const bevel=(data[index-dx*4+3]?0:1)-(data[index+dy*stride*4+3]?0:2)
        const shade=data[index]?4.2:(word?5.35:7.15)+bevel+seed*1.8+v*-.65-1
        // Sección del cilindro que cabe dentro de esta línea incluso al girar.
        const radius=Math.sqrt(Math.max(0,(size*.46)**2-(y-axis)**2))
        const depth=radius*sin(u*12+v*3+seed*.54)
        const point={x,y,u,v,sx,sy,initial,seed,shade,axis,depth}
        if(initial) initials.push(point)
        points.push(point)
      }
      // Correspondencia angular para mantener reconocibles el arco de la G
      // y el pie de la L mientras viajan hasta sus posiciones en la firma.
      const ox=(r.left-area.left)*scale+cap.width*.5
      const gx=w*.5+block*(word?4:-3.5)
      const starts=initials.map(p=>({x:p.sx,y:p.sy,angle:Math.atan2(p.sy-h*.5,p.sx-gx)}))
      starts.sort((a,b)=>a.angle-b.angle)
      initials.sort((a,b)=>Math.atan2(a.y-axis,a.x-ox)-Math.atan2(b.y-axis,b.x-ox))
      initials.forEach((p,i)=>{p.sx=starts[i].x;p.sy=starts[i].y})
    }
    last=-1
    title.classList.toggle('painted',points.length>0)
  }

  function paint(time:number,elapsed:number,exit:number) {
    if(!ctx || !points.length) return
    const dt=Math.min(.1,Math.max(0,time-previous))
    previous=time
    if (exit>=1) {
      if(!blank) ctx.clearRect(0,0,w,h)
      tracking=false
      force=0
      blank=true
      return
    }
    // Amortiguación exponencial en segundos, independiente de la tasa de refresco.
    const active=tracking && !paused() && elapsed>1.4 && exit===0
    const chase=1-Math.exp(-dt*19)
    x0+=(mouseX-x0)*chase
    y0+=(mouseY-y0)*chase
    force+=(Number(active)-force)*(1-Math.exp(-dt*(active?14:10)))
    if(!active && force<.003) force=0
    // En reposo el relieve cambia de luz, sin desplazar la silueta.
    const settled=elapsed>1.68 && exit===0 && !active && !force
    if(settled && !blank && time-last<.065) return
    last=settled?time:-1
    blank=false
    ctx.clearRect(0,0,w,h)
    const move=smooth((elapsed-.35)/.79)
    const range2=(size*.9)**2
    const turn=smooth(exit*1.55)
    const bend=4*move*(1-move)
    const light=time*1.25
    if(move===0) {
      ctx.globalAlpha=.69*(1-smooth((elapsed-.2)/.15))
      ctx.fillStyle='#ffba94'
      logo.forEach((line,j)=>[...line].forEach((bit,i)=>{
        if(bit==='1') ctx.fillRect(round(w/2+block*(i-6.5)),round(h/2+block*(j-3.5)),Math.ceil(block),Math.ceil(block))
      }))
    }
    for(const p of points) {
      let {x,y}=p
      let opacity=1
      if(!settled && elapsed<1.68) {
        if(p.initial) {
          x=p.sx+(x-p.sx)*move
          y=p.sy+(y-p.sy)*move-bend*size*(.2+p.seed*.14)
        } else {
          opacity=smooth((elapsed-.74-.51*p.u-p.seed*.09)/.32)
          if (!opacity) continue
          x-=(1-opacity)*size*(.35+p.seed*.36)
          y+=(1-opacity)*size*(.27*sin(p.u*7)+.45*(p.seed-.5))
        }
      }
      let ripple=0
      if(force>0) {
        const rx=x-x0, ry=y-y0
        const falloff=1-(rx*rx+ry*ry)/range2
        if(falloff>0) {
          ripple=force*falloff*falloff*(1-turn)
          x+=ripple*(rx*.5-ry*.76)
          y+=ripple*(ry*.5+rx*.76)
        }
      }
      if(exit>0) {
        // La cinta se enrolla sobre su propio eje. En móvil cada renglón
        // conserva su centro y los signos no viajan hacia el retrato.
        const angle=turn*(3.9+1.2*sin(p.u*7)+p.seed*.6)
        const cross=(y-p.axis)*cos(angle)-p.depth*sin(angle)
        x+=turn*((w*.5-x)*.27+p.depth*.74+size*.22*(p.seed-.5))
        y=p.axis+cross
        opacity*=1-smooth(exit)
      }
      const wave=sin(p.x/size*2.8+p.v*1.2-light)
      const shade=round(Math.max(0,Math.min(8,p.shade+wave*.92-exit*3-ripple*4.5)))
      const glyph=round(3+p.seed*3+wave)
      ctx.globalAlpha=opacity
      ctx.drawImage(atlas,glyph*dx,shade*dy,dx,dy,round(x-dx/2),round(y-dy/2),dx,dy)
    }
    ctx.globalAlpha=1
  }
  return {measure,paint}
}
