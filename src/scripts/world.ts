// Coloca el planeta detrás de cada proyecto y traduce el desplazamiento en paseo.
import { animate, paused, onMotionChange } from './motion'
import { journey, stops } from './stageScenes'
import { planet, tuner, pacer, ink, HOME, REACH, type Pose } from './planet'
import { framing, order, shots } from './shots'
import { fly } from './portal'

// El cielo lee esto: con el planeta a la vista, el agujero negro sale por detrás de él.
export const world = {show:0, x:0, y:0, unit:0, calm:false}

const HEAD = .94   // aire sobre la captura, en radios (margen de .exhibit)
const SINK = .36   // del borde de la captura al centro del lienzo
const stand = [-.24,-.36,.09,.22,-.14,.19]   // dónde se para el muñeco para no tapar cada barrio
const rest = .37   // parte compilada en reposo

const clamp = (x:number,a=0,b=1) => Math.max(a,Math.min(b,x))
const smooth = (a:number,b:number,x:number) => { const t=clamp((x-a)/(b-a)); return t*t*(3-2*t) }
const mix = (a:number,b:number,t:number) => a+(b-a)*t

const stage = document.querySelector<HTMLElement>('.planet')!
const canvas = stage.querySelector('canvas')!
const homes = [...document.querySelectorAll<HTMLElement>('[data-project] .perspective')]
const last = homes.length-1

async function start(file:Promise<Response>) {
  const view = await planet(canvas,file).catch(()=>undefined)
  if (!view) return
  let spots:{x:number,y:number,text:number,edge:number,floor:number}[]=[], unit=0, side=0
  let turn=journey-1, speed=0, solid=0, born=0, arrived=-1, since=0, before=0, clock=0, place=0
  let px=0,py=0,tx=0,ty=0,lens=0,lensOn=false,moved=0,beside=-1
  let quality=1, warm=true, gone=false
  const lamps=Array(7).fill(.2)

  function measure() {
    unit=parseFloat(getComputedStyle(homes[0].querySelector('.exhibit')!).marginTop)/HEAD
    if (!unit) return
    spots=homes.map((home,i)=>{
      const x=home.offsetLeft+home.offsetWidth/2, copy=home.parentElement!.querySelector<HTMLElement>('.copy')!
      const away=copy.offsetLeft-x, column=copy.offsetTop<home.offsetTop+home.offsetHeight
      const y=home.offsetTop-stops[i+1]+(HEAD+SINK)*unit
      return {x,y,text:Math.sign(away),
        // En una columna el texto queda debajo: el planeta se apaga antes de llegar a él.
        floor:column ? -1 : .5-(copy.offsetTop-stops[i+1]-y)/(REACH*2*unit),
        edge:column ? copy.offsetLeft+(away>0 ? -6 : copy.offsetWidth+6) : x+Math.sign(away)*2*innerWidth}
    })
    const next=Math.round(REACH*2*unit)
    if (trip) {
      stretch(true); trip.to=framing(order[trip.index])
      if (trip.way<0) settle(trip.index)
    } else if (next!==side) {
      side=next
      canvas.style.width=canvas.style.height=side+'px'
      fit()
    }
    draw(clock)
  }

  const mark=()=>innerWidth<=800 ? 4.4 : 6.2   // lado de cada signo
  const fit=()=>view.resize(side,side,Math.min(devicePixelRatio,2,1500/side)*quality,mark())

  const adapt=tuner(next=>{ quality=next; fit() })

  // Viaje a una ficha: el lienzo pasa a ocupar la ventana y la cámara entra en el barrio, hasta el mismo encuadre
  // con el que empieza la página siguiente. Al volver con «Atrás», sale por el mismo camino.
  let trip:{index:number,t:number,way:1|-1,to:ReturnType<typeof framing>,x:number,y:number,solid:number,lamps:number[],turn:number,rush:number,pace:(lapse:number)=>number,done?:()=>void} | undefined
  function stretch(on:boolean) {
    const w=document.documentElement.clientWidth, h=innerHeight
    canvas.style.width=(on ? w : side)+'px'; canvas.style.height=(on ? h : side)+'px'
    if (on) { canvas.style.transform='none'; view!.resize(w,h,Math.min(devicePixelRatio,2,Math.sqrt(1.55e6/(w*h)))*quality,mark()) }
    else fit()
  }
  fly((url,_,done)=>{
    const index=order.findIndex(id=>url.pathname.endsWith('/'+id))
    if (gone || !side || index<0 || url.hash || world.show<.8 || Math.abs(turn-index)>.4) return
    const place=order[index]
    new Image().src=`/images/barrios/${place}.webp`
    // El robot acaba la jugada que tenga a medias antes de llegar.
    trip={index,t:0,way:1,to:framing(place),x:world.x,y:world.y,solid,lamps:[...lamps],turn,rush:place==='cevichess' ? Math.max(0,5.4-clock%9) : 0,pace:pacer(),done}
    stretch(true)
    return ()=>{}
  })
  function land() { trip=undefined; stretch(false); measure() }
  // La vuelta acaba en su proyecto. La altura guardada no basta: la última ficha puede ser otra, o la ventana haber cambiado.
  function settle(index:number) {
    document.getElementById(order[index])!.scrollIntoView({behavior:'instant'})
    place=world.x=spots[index].x; world.y=spots[index].y
    if (trip) Object.assign(trip,{index,to:framing(order[index]),x:place,y:world.y,solid:rest,turn:index,lamps:lamps.map((_,i)=>i===index ? 1.1 : i===6 ? .7 : .14)})
    document.dispatchEvent(new Event('scene-jump'))
  }
  // Si la página no llegó a cambiar, la cámara deshace el camino.
  document.addEventListener('dive-end',()=>{ if (trip) { trip.way=-1; trip.done=undefined } })
  // La página se guarda con sus textos ya apartados: al volver no asoman hasta que la cámara ha salido.
  const aside=()=>document.documentElement.classList.toggle('dive-active',!!trip)
  window.addEventListener('pagehide',aside)
  window.addEventListener('pageshow',e=>{
    if (!e.persisted) return
    let from=''
    try { from=JSON.parse(sessionStorage.getItem('gl-trip')!)?.back; sessionStorage.removeItem('gl-trip') } catch {}
    if (trip) trip.way=-1
    const back=order.findIndex(id=>id===from), index=back<0 ? trip?.index : back
    if (index!==undefined && spots.length) settle(index)
    if (trip && paused()) land()
    aside()
  })
  function flight(delta:number) {
    const go=trip!, {index,to,way}=go, place=order[index], end=shots[place]
    go.t=clamp(go.t+way*delta/(way>0 ? 1.2 : 1))
    const k=go.t**3*(go.t*(go.t*6-15)+10), log=(a:number,b:number)=>Math.exp(mix(Math.log(a),Math.log(b),k)), late=smooth(.5,1,k)
    const away=log(HOME.away,end.away), h=innerHeight, bell=4*k*(1-k), step=shots[place].stand-stand[index]
    document.documentElement.classList.toggle('dive-active',way>0 || go.t>.42)
    // land() ya dibuja la portada: no hace falta otro cuadro del viaje.
    if (way<0 && !go.t) return land()
    view!.render({
      time:clock+go.rush*go.t, turn:mix(go.turn,index,k), speed:Math.abs(step)>.08 ? Math.sign(step)*.4*bell : 0,
      solid:mix(go.solid,1,smooth(0,.6,k)), fade:1, lamps:go.lamps.map((v,i)=>mix(v,i===index ? 1.1 : i===6 ? .7 : .3,k)), since:9, deal:place==='cevichess' ? smooth(.22,.8,go.t) : 0,
      stand:mix(stand[index],end.stand,k), x:0, y:0, lens:[0,0,0], shade:smooth(.1,.6,k), air:ink(end.air).map(v=>v*.5*k),
      edge:[to.edge[0],to.edge[1],to.edge[2]*late], floor:mix(-.1,1-to.tall/h*(1-to.floor),late), roof:to.roof*to.tall/h*late,
      shot:{away,unit:log(unit*HOME.away,to.unit*end.away)/away,x:mix(go.x,to.x,k),y:mix(go.y,to.y,k),aim:mix(HOME.aim,end.aim,k),lift:mix(HOME.lift,end.lift,k),around:mix(HOME.around,end.around,k)},
    })
    if (way>0 && go.t===1) { go.done?.(); go.done=undefined }
  }

  function draw(t:number, real=0) {
    if (gone) return
    clock=t
    if (trip) { flight(trip.pace(real)); before=t; return }
    // En reposo bastan 30 cuadros. Solo se los salta el bucle: tras cambiar de tamaño el lienzo está vacío y hay que dibujar.
    if (world.calm && real && t-before<.03) return
    const lapse=t-before, delta=clamp(lapse,0,.06); before=t
    const still=paused()
    const here=clamp(journey,0,last+2)
    const show=still ? Number(here>.55 && here<last+1.55) : smooth(.38,.86,here)*(1-smooth(last+1.28,last+1.74,here))
    born=still ? 1 : Math.min(1,born+delta/.7)
    world.show=show*born
    stage.style.visibility=world.show ? 'visible' : 'hidden'
    // El primer cuadro se dibuja invisible: prepara la gráfica antes de que haga falta.
    if (!side || !world.show && !warm) { world.calm=false; solid=place=0; arrived=-1; turn=clamp(journey-1,-.4,last+.4); return }

    // El giro persigue al desplazamiento con velocidad acotada: saltar varios
    // proyectos es un paseo rápido, no un corte.
    const goal=clamp(still ? Math.round(journey-1) : journey-1,-.4,last+.4), diff=goal-turn
    const limit=delta*(1.3+Math.max(0,Math.abs(diff)-1)*3.2)
    const move=still ? diff : clamp(diff*(1-Math.exp(-delta*6)),-limit,limit)
    turn+=move
    speed=still ? 0 : mix(speed,delta ? move/delta : 0,1-Math.exp(-delta*10))
    const near=clamp(Math.round(turn),0,last)
    if (Math.abs(speed)<.16 && Math.abs(turn-near)<.2) {
      if (arrived!==near) { arrived=near; since=0 }
    } else if (Math.abs(turn-near)>.3) arrived=-1
    since+=delta
    solid=still ? rest : mix(solid,rest*show-.07*clamp(Math.abs(speed)*1.4),1-Math.exp(-delta*2.6))
    for (let i=0;i<6;i++) {
      const lit=i===beside ? 1.1 : .14+.96*(1-smooth(.3,.72,Math.abs(turn-i)))
      lamps[i]=still ? lit : mix(lamps[i],lit,1-Math.exp(-delta*4))
    }
    lamps[6]=.7

    // El sitio lo marca el desplazamiento, no el giro: así nunca se queda detrás del texto que llega.
    const at=clamp(still ? Math.round(journey-1) : journey-1,0,last), i=Math.floor(at), j=Math.min(last,i+1), f=smooth(.08,.92,at-i)
    const enter=1-smooth(.38,1,here), leave=smooth(last+1.2,last+1.8,here), close=spots[f<.5 ? i : j]
    const step=clamp(Math.floor(turn),0,last), x=mix(spots[i].x,spots[j].x,f)
    place=still || !place ? x : mix(place,x,1-Math.exp(-delta*9))
    world.unit=unit
    world.x=place
    world.y=mix(spots[i].y,spots[j].y,f)+(enter*.7+leave*.5)*unit
    canvas.style.transform=`translate3d(${(world.x-side/2).toFixed(1)}px,${(world.y-side/2).toFixed(1)}px,0)`
    px+=(tx-px)*(1-Math.exp(-delta*7)); py+=(ty-py)*(1-Math.exp(-delta*7))
    lens=mix(lens,lensOn && !still ? 1 : 0,1-Math.exp(-delta*9))
    const look=(v:number)=>still ? 0 : clamp(v/unit,-1,1)
    const pose:Pose={
      time:still ? 3 : t, turn, speed, solid, fade:world.show, lamps, since:still ? 99 : since,
      stand:mix(stand[step],stand[Math.min(last,step+1)],smooth(.08,.92,turn-step)), x:look(px-world.x), y:look(py-world.y+unit*.7),
      floor:mix(spots[i].floor,spots[j].floor,f),
      edge:[close.text,close.text*(close.edge-place)/side,(1-2*Math.min(f,1-f))**3],
      lens:[tx-world.x+side/2,ty-world.y+side/2,lens*Math.min(78,unit*.3)],
      shot:{...HOME,unit:side/2/REACH,x:side/2,y:side/2},
    }
    if (!still && !world.calm && real && born===1) adapt(real)
    world.calm=!still && since>3 && Math.abs(speed)<.004 && Math.abs(diff)<.004 && t-moved>.5
    view!.render(pose)
    warm=false
  }

  new ResizeObserver(measure).observe(document.body)
  window.addEventListener('resize',measure)
  document.addEventListener('scene-jump',()=>{ turn=clamp(journey-1,0,last); speed=0; arrived=-1; draw(clock) })
  window.addEventListener('pointermove',e=>{
    tx=e.clientX; ty=e.clientY; moved=clock
    lensOn=e.pointerType!=='touch' && !(e.target instanceof Element && e.target.closest('a,button,select,video,header,.copy'))
  },{passive:true})
  document.addEventListener('pointerleave',()=>{lensOn=false})
  // Los barrios vecinos asoman a los lados: pulsar uno lleva hasta él. En el actual repite el saludo.
  const tabs=document.querySelectorAll<HTMLAnchorElement>('.index a')
  homes.forEach((home,i)=>{
    const pick=(e:MouseEvent)=>{
      if (!world.show || (e.target as Element).closest('button,a,video')) return
      const dx=(e.clientX-world.x)/unit, dy=(world.y-e.clientY)/unit+HOME.aim, angle=Math.atan2(dx,dy), far=Math.hypot(dx,dy)
      const next=far>.92 && far<1.8 && Math.abs(angle)>.6 && Math.abs(angle)<1.9 ? i+Math.sign(angle) : i
      return next<0 || next>last ? i : next
    }
    home.addEventListener('pointermove',e=>{ const next=pick(e); beside=next===undefined || next===i ? -1 : next; home.style.cursor=beside<0 ? '' : 'pointer' })
    home.addEventListener('pointerleave',()=>{beside=-1})
    home.addEventListener('click',e=>{
      const next=pick(e)
      if (next===i) { since=0; world.calm=false }
      else if (next!==undefined) tabs[next].click()
    })
  })
  let shown=-1
  window.addEventListener('scroll',()=>{ if (paused() && shown!==Math.round(journey)) { shown=Math.round(journey); draw(clock) } },{passive:true})
  onMotionChange(()=>{
    if (trip && trip.way<0 && paused()) { land(); aside() }
    draw(clock)
  })
  canvas.addEventListener('webglcontextlost',()=>{
    const done=trip?.done
    gone=true; world.show=0; world.calm=false; trip=undefined
    aside(); stage.remove(); done?.()
  })
  document.fonts.ready.then(measure)
  measure()
  animate(canvas.parentElement!,draw)
}

// El archivo baja mientras se ve la portada; se monta al terminar la entrada para no quitarle cuadros.
const connection=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection
if (homes.length && !connection?.saveData && 'DecompressionStream' in window) {
  const soon=()=>{
    const file=fetch('/planeta.bin',{priority:'low'})
    file.catch(()=>{})
    const wait=()=>{
      if (document.documentElement.matches('.entering,.performing,.iris-active,.poof-active')) setTimeout(wait,200)
      else if ('requestIdleCallback' in window) requestIdleCallback(()=>start(file),{timeout:1200})
      else setTimeout(()=>start(file),300)
    }
    wait()
  }
  if (document.readyState==='complete') soon()
  else window.addEventListener('load',soon,{once:true})
}
