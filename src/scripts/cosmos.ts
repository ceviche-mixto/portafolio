// El disco se rasteriza una vez. La mitad posterior se ve por encima y
// debajo de la sombra, mientras la cara próxima cruza por delante.
function accretion() {
  const map=document.createElement('canvas')
  map.width=1080
  map.height=640
  const c=map.getContext('2d')!
  c.translate(540,320)
  c.rotate(-.29)
  const glow=c.createRadialGradient(0,0,96,0,0,287)
  glow.addColorStop(0,'#ffddab')
  glow.addColorStop(.16,'#ff995b96')
  glow.addColorStop(.47,'#ae4f5045')
  glow.addColorStop(1,'#773e9000')
  c.fillStyle=glow
  c.fillRect(-300,-300,600,600)
  c.fillStyle='#03020b'
  c.beginPath()
  c.arc(0,0,108,0,2*Math.PI)
  c.fill()
  c.globalCompositeOperation='lighter'
  function arc(front:boolean,r:number,weight:number) {
    const outer=155+334*r
    const inner=113+72*r
    const hot=(1-r)**2
    c.lineWidth=weight
    c.strokeStyle=r<.11?'#ffeed9':r<.38?'#ff9851':'#eb5748'
    c.globalAlpha=(.014+.06*hot)*(1-r)*(.73+.32*Math.sin(r*163)+.22*Math.cos(93*r)+.18*Math.cos(417*r))
    c.beginPath()
    if(front) {
      c.ellipse(0,0,outer,24+74*r,0,0,Math.PI)
    } else {
      c.ellipse(0,0,inner,inner*.98,0,Math.PI,2*Math.PI)
      c.moveTo(106+48*r,0)
      c.ellipse(0,0,106+48*r,109+42*r,0,0,Math.PI)
      c.moveTo(outer,0)
      c.ellipse(0,0,outer,10+42*r,0,Math.PI,2*Math.PI)
    }
    c.stroke()
  }
  for(const front of [false,true]){
    if(front){
      c.globalCompositeOperation='source-over'
      c.fillStyle='#030209'
      c.globalAlpha=1
      c.beginPath()
      c.arc(0,0,100,0,Math.PI*2)
      c.fill()
      c.globalCompositeOperation='lighter'
    }
    for(let i=0;i<400;i++){
      const r=i/400
      arc(front,r,2.6)
      if(i%6===0) arc(front,r,22)
      if(i%3===0){
        c.strokeStyle=i%2?'#ffe1b8':'#ff7953'
        c.lineWidth=1+i%4*.45
        c.globalAlpha=(1-r)*.42
        const start=(i*2.39996)%Math.PI
        c.beginPath()
        if(front) c.ellipse(0,0,155+334*r,24+74*r,0,start,start+.35)
        else c.ellipse(0,0,114+88*r,110+88*r,0,start+Math.PI,start+Math.PI+.63)
        c.stroke()
      }
    }
  }
  // Bruma difusa en torno a la órbita de fotones, calculada una sola vez.
  c.globalAlpha=.17
  c.lineWidth=1.4
  c.strokeStyle='#edb79f'
  for(const r of [149,154,198]) {
    c.beginPath()
    c.arc(0,0,r,0,2*Math.PI)
    c.stroke()
  }
  return map
}

export function skyLayer(){
  const disk=accretion()
  return (c:CanvasRenderingContext2D,w:number,h:number,t:number,s:number,x:number,y:number,dawn:number,diskY:number,near:{show:number,x:number,y:number,unit:number})=>{
    const mobile=w<=800
    // Plano lejano: la cámara apenas desplaza el horizonte. Las dos lunas
    // y el volumen tipográfico en primer plano recorren distancias mayores.
    const size=Math.min(w*(mobile?.39:.22),h*.42,370)
    const home=1-Math.min(1,s*1.45)
    // Con el planeta a la vista el disco asoma tras su horizonte, nunca tras el texto.
    const mix=(a:number,b:number)=>a+(b-a)*near.show
    const left=mix(w*(mobile?.822+.047*home:.852)-size*.024*Math.sin(s*.72),near.x+near.unit*.86)+x*3
    const top=mix(diskY*home+(1-home)*Math.max(126,h*(mobile?.212:.244))-h*.042*Math.sin(s*.61),near.y-near.unit*.98)+y*2
    const quiet=1-.82*Math.min(1,Math.max(0,(s-6.2)/.6))
    c.save()
    // Desviar la luz de las estrellas cercanas al borde de la sombra.
    for(let i=1;i<=175;i++){
      const dx=w*((i*.618034)%1)-left+x*6
      const dy=h*((i*.414214+1-s*.029)%1)-top+y*6
      const scale=1+size*size*.009/(dx*dx+dy*dy+size*size*.001)
      const lit=Math.min(1,Math.max(0,3*dawn-(i%19)/19))
      c.globalAlpha=lit*(.39+.28*Math.sin(i+t*.8))
      c.fillStyle=i%3?'#b4c4ff':'#ffcd99'
      c.fillRect(left+dx*scale,top+dy*scale,i%9?1:2,1.5)
    }
    c.globalAlpha=quiet*dawn*((mobile?.67:.74)-.38*Math.min(1,s)+.22*near.show)
    const span=size*(.35+.65*dawn)
    c.drawImage(disk,left-span/2,top-span*.296,span,span*.5926)
    c.globalAlpha*=1-near.show   // con el planeta delante, los otros dos sobran
    for(let n=0;n<2;n++){
      const r=Math.min(w,h)*(n?.016:.042)
      const px=w*(n?.93:.095)+x*(n?9:22)
      const py=h*(n?.72:.78)+y*18-54*Math.sin(s*.94+n)+(1-dawn)*r*3
      const planet=c.createRadialGradient(px-r*.76,py+r*.4,r,px-r*.76,py+r*.4,r*1.88)
      planet.addColorStop(0,'#09081c')
      planet.addColorStop(.7,n?'#90454a':'#373264')
      planet.addColorStop(.94,n?'#ffc087':'#acafff')
      planet.addColorStop(1,'#ffead2')
      c.fillStyle=planet
      c.beginPath()
      c.arc(px,py,r,0,Math.PI*2)
      c.fill()
    }
    c.restore()
  }
}
