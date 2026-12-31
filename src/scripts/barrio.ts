// El barrio de la ficha: monta el planeta sobre su cartel y deja que la demo de cada proyecto mueva las piezas.
import { animate, paused, onMotionChange } from './motion'
import { planet, tuner, pacer, clamp, smooth, ink, HOME, type Pose } from './planet'
import { framing, order, shots, type Place } from './shots'
import { fly } from './portal'

export const barrio = document.querySelector<HTMLElement>('.barrio')!
export const id = barrio.dataset.barrio as Place
export const set = barrio.querySelector<HTMLElement>('.set')!
const canvas = set.querySelector('canvas')!
const turn = order.indexOf(id)

export type View = NonNullable<Awaited<ReturnType<typeof planet>>>
type Scene = (pose:Pose, delta:number, view:View) => void
let scene:Scene | undefined, begin:((view:View)=>void) | undefined, end:((view:View)=>void) | undefined

export const pose:Pose = {
  time:0, turn, speed:0, solid:1, fade:1, lamps:Array.from({length:7},(_,i)=>i===6 ? .7 : i===turn ? 1.1 : .3),
  since:0, stand:shots[id].stand, x:0, y:0, lens:[0,0,0], edge:[-1,9,0], floor:0,
  shot:{...shots[id],unit:0,x:0,y:0}, shade:1, joy:9, air:ink(shots[id].air).map(v=>v*.5),
}
let view:View | undefined, before=0, busy=0, quality=1, queued=0, tx=0, ty=0
// La cámara va a lo que se toca: look() pide un encuadre y draw() lo alcanza con calma, o de golpe si es un corte.
const {aim,lift,around}=shots[id], rest={side:0,aim,lift,around,zoom:1}
const now={...rest}, goal={...rest}, base={unit:0,x:0,y:0}
export function look(to:Partial<typeof rest>={}, cut=false) {
  Object.assign(goal,rest,to)
  if (cut) Object.assign(now,goal)
  wake()
}
const tune = tuner(next=>{ quality=next; fit() })

// La demo se apunta aquí: frame corre antes de cada cuadro; ready, una vez, con el planeta montado;
// after, tras dibujar, para lo que va enganchado a la escena.
export function stage(frame:Scene, ready?:(view:View)=>void, after?:(view:View)=>void) {
  scene=frame; begin=ready; end=after
  if (view) { ready?.(view); wake() }
}
// Algo ha cambiado: vuelve a 60 cuadros o, en pausa, dibuja el resultado. En pausa cada cuadro llega ya al final
// de sus animaciones, así que una escena que pide otro mientras se dibuja no lo necesita.
let drawing=false
export function wake() {
  busy=1.5
  if (paused() && view && !queued && !drawing) queued=requestAnimationFrame(()=>{ queued=0; draw(before) })
}
export function cheer() { pose.joy=0; wake() }

function fit() {
  const w=set.clientWidth, h=set.clientHeight
  view?.resize(w,h,Math.min(devicePixelRatio,2,Math.sqrt(1.55e6/(w*h)))*quality,innerWidth<=800 ? 5 : 7)
}
function measure() {
  const {unit,x,y,floor,roof,edge}=framing(id)
  Object.assign(base,{unit,x,y})
  Object.assign(pose,{floor,roof,edge})
}

let filming=false
function draw(t:number, real=0) {
  if (!view || filming) return
  const lapse=t-before, still=paused()
  if (!still && busy<=0 && lapse>0 && lapse<.03) return   // en reposo bastan 30 cuadros
  const delta=still ? 9 : clamp(lapse,0,.06), ease=1-Math.exp(-delta*6)
  if (!still && busy>0 && real) tune(real)
  before=t; busy-=delta
  pose.time=still ? 3 : t
  drawing=true
  try { advance(delta,ease,still) } finally { drawing=false }
}
function advance(delta:number, ease:number, still:boolean) {
  if (!view) return
  pose.since+=delta; pose.joy!+=delta
  pose.x+=((still ? 0 : tx)-pose.x)*ease; pose.y+=((still ? 0 : ty)-pose.y)*ease
  const turn=1-Math.exp(-delta*3.4)
  for (const key of Object.keys(goal) as (keyof typeof goal)[]) {
    const gap=goal[key]-now[key]
    now[key]+=gap*turn
    if (Math.abs(gap)>.004) busy=Math.max(busy,.2)
  }
  const {zoom,...aim}=now
  Object.assign(pose.shot,base,aim,{unit:base.unit*zoom})
  scene?.(pose,delta,view)
  view.render(pose)
  end?.(view)
}

// Rodaje: la demo pide los cuadros de uno en uno, sin reloj y en cuadrado, y espera a cada uno antes del siguiente.
export async function shoot(side:number, frames:number, fps:number, before:(i:number)=>void, after:(i:number)=>Promise<void>) {
  const time=pose.time, k=side/set.clientHeight
  filming=true
  set.classList.add('filming')
  try {
    for (let i=0;i<frames;i++) {
      if (!view) throw new Error('Sin 3D')
      if (!i) {
        view.resize(side,side,1,7*k)
        Object.assign(base,{unit:base.unit*k,x:side/2,y:side*.62})
        pose.edge=[-1,9,0]; pose.floor=-1; pose.roof=undefined
      }
      before(i); pose.time=time+i/fps; advance(1/fps,1,false); await after(i)
    }
  } finally {
    filming=false
    set.classList.remove('filming')
    measure(); fit(); wake()
  }
}

// Sin WebGL2 o ahorrando datos queda el cartel; las demos que solo viven dentro del 3D se retiran.
const flat=()=>barrio.classList.add('flat')
async function start(file:Promise<Response>) {
  view=await planet(canvas,file).catch(()=>undefined)
  if (!view) return flat()
  measure(); fit()
  begin?.(view)
  busy=3
  draw(0)
  set.classList.add('live')
  new ResizeObserver(()=>{ if (!filming) { measure(); fit(); draw(before) } }).observe(set)
  barrio.addEventListener('pointermove',e=>{
    if (e.pointerType==='touch') return
    tx=clamp((e.clientX/innerWidth-.6)*1.6,-1,1); ty=clamp((e.clientY/innerHeight-.5)*1.6,-1,1); busy=Math.max(busy,.6)
  },{passive:true})
  canvas.addEventListener('webglcontextlost',()=>{ view=undefined; set.classList.remove('live'); flat() })
  onMotionChange(()=>{ busy=1; draw(before) })
  animate(set,draw)
}
const connection=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection
if ('DecompressionStream' in window && !connection?.saveData) {
  const file=fetch('/planeta.bin')
  file.catch(()=>{})
  // Primero se pinta la página con su cartel; tras un viaje, además, se espera a que haya llegado el texto.
  requestAnimationFrame(()=>setTimeout(()=>start(file),document.documentElement.dataset.arrival==='dive' ? 750 : 0))
} else flat()

// Salidas. Al siguiente proyecto se va andando: el planeta gira un barrio y la cámara entra en él.
// A la portada se vuelve por el historial, que la conserva tal y como quedó al salir.
let shell:HTMLElement | undefined
function walk(to:number, done:()=>void) {
  const place=order[to], end=framing(place), last=shots[id], next=shots[place], w=document.documentElement.clientWidth, h=innerHeight
  new Image().src=`/images/barrios/${place}.webp`
  shell=document.createElement('div')
  shell.className='trip'
  shell.append(canvas)
  document.body.append(shell)
  filming=true
  view!.resize(w,h,Math.min(devicePixelRatio,2,Math.sqrt(1.55e6/(w*h)))*quality,innerWidth<=800 ? 5 : 7)
  const mix=(a:number,b:number,k:number)=>a+(b-a)*k, low=.40*Math.min(h,w*1.15)
  const pace=pacer()
  let t=0, then=performance.now()
  const tick=(now:number)=>{
    if (!view) return done()
    if (!shell) return
    const delta=pace(Math.max(0,now-then)/1000); then=now
    t=Math.min(1,t+delta/1.75)
    const turned=smooth(.08,.72,t), s=clamp((t-.34)/.66), k=s**3*(s*(s*6-15)+10), late=smooth(.5,1,k)
    const away=Math.exp(mix(Math.log(5.6),Math.log(next.away),k)), near=turned>.5 ? place : id
    pose.time+=delta
    view.render({...pose,turn:turn+turned,speed:.95*Math.min(1,4.2*turned*(1-turned)),solid:1,props:undefined,acts:undefined,day:undefined,deal:1,shade:1,since:9,joy:9,x:0,y:0,
      lamps:pose.lamps.map((_,i)=>i===6 ? .7 : .3+.8*(i===turn ? 1-turned : i===to ? turned : 0)), stand:mix(last.stand,next.stand,turned), air:ink(shots[near].air).map(v=>v*.5*Math.abs(2*turned-1)),
      edge:[end.edge[0],end.edge[1],end.edge[2]*late], floor:mix(-.1,1-end.tall/h*(1-end.floor),late), roof:end.roof*end.tall/h*late,
      shot:{away,unit:Math.exp(mix(Math.log(low*5.6),Math.log(end.unit*next.away),k))/away,x:mix(w/2,end.x,k),y:mix(h*mix(1.62,.80,smooth(0,.42,t)),end.y,k),aim:mix(HOME.aim+.35,next.aim,k),lift:mix(.24,next.lift,k),around:0}})
    if (t<1) requestAnimationFrame(tick)
    else done()
  }
  requestAnimationFrame(tick)
}
interface History { entries():{key:string,url:string}[], currentEntry:{index:number}, traverseTo(key:string):{committed:Promise<unknown>,finished:Promise<unknown>} }
fly((url,link,done)=>{
  const to=order.findIndex(place=>url.pathname.endsWith('/'+place)), {navigation}=window as unknown as {navigation?:History}
  if (to>=0 && view && !filming && !url.hash) { walk(to,done); return ()=>{} }
  const home=link.closest('.return') && navigation?.entries().slice(0,navigation.currentEntry.index).reverse().find(e=>new URL(e.url).pathname===url.pathname)
  if (!home) return
  // El texto se aparta y la cámara vuelve a su sitio antes de salir. Si el navegador no guardó la portada, se abre con el efecto de siempre.
  look()
  barrio.dispatchEvent(new Event('leave'))
  const timer=setTimeout(()=>{
    try {
      sessionStorage.setItem('gl-trip',JSON.stringify({url:home.url,kind:'poof',back:id,time:Date.now()}))
    } catch {}
    // Si el historial falla o no contesta, se va por el enlace.
    let away=false
    const late=()=>{ if (!away) done() }
    setTimeout(late,2500)
    document.addEventListener('dive-end',()=>{ away=true },{once:true})
    const {committed,finished}=navigation!.traverseTo(home.key)
    committed.catch(late); finished.catch(()=>{})
  },340)
  return ()=>clearTimeout(timer)
})
// Al irse, o si la página no llegó a cambiar, el lienzo vuelve a su barrio.
document.addEventListener('dive-end',()=>{
  if (!shell) return
  set.prepend(canvas)
  shell.remove(); shell=undefined; filming=false
  measure(); fit(); wake()
})

const bar = () => document.documentElement.classList.toggle('scrolled',scrollY>16)
window.addEventListener('scroll',bar,{passive:true})
bar()
