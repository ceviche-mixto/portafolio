// Carteles de las fichas: cada barrio dibujado por planet.ts con el encuadre de la página y fondo transparente.
// Se ven hasta que arranca WebGL2, y siempre que no se puede o no se quiere cargar el planeta.
//   node motion/planeta/carteles.mjs [barrio…]
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright'

const root=new URL('../../',import.meta.url), read=path=>readFileSync(new URL(path,root))
const script=path=>stripTypeScriptTypes(read(path).toString()).replace(/from '\.\/(\w+)'/g,"from '/$1.js'")
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage()
page.on('pageerror',e=>console.error(e.message))
await page.route('http://planeta/**',route=>{
  const path=new URL(route.request().url()).pathname
  if (path==='/') return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'})
  if (path.endsWith('.js')) return route.fulfill({contentType:'text/javascript',body:script('src/scripts'+path.replace('.js','.ts'))})
  return route.fulfill({contentType:'application/octet-stream',body:read('public'+path)})
})
await page.goto('http://planeta/')
mkdirSync(new URL('public/images/barrios/',root),{recursive:true})
const wanted=process.argv.slice(2)
for (const [id,data] of Object.entries(await page.evaluate(async wanted=>{
  const {planet,ink}=await import('/planet.js'), {shots,order}=await import('/shots.js')
  const canvas=document.querySelector('canvas'), view=await planet(canvas), W=1820, H=1120, unit=W/2.6, out={}
  view.resize(W,H,1,7)
  for (const id of order) {
    if (wanted.length && !wanted.includes(id)) continue
    const {aim,away,lift,around,stand,air}=shots[id], turn=order.indexOf(id)
    const pose={time:0,turn,speed:0,solid:1,fade:1,lamps:Array.from({length:7},(_,i)=>i===6 ? .7 : i===turn ? 1.1 : .3),since:9,stand,x:0,y:0,lens:[0,0,0],
      edge:[-1,9,0],floor:-1,deal:1,shade:1,air:ink(air).map(v=>v*.5),shot:{aim,away,lift,around,unit,x:1.3*unit,y:.96*unit}}
    view.render(pose); view.render(pose)
    out[id]=await new Promise(done=>canvas.toBlob(blob=>{ const reader=new FileReader(); reader.onload=()=>done(reader.result); reader.readAsDataURL(blob) },'image/webp',.8))
  }
  return out
},wanted))) {
  const bytes=Buffer.from(data.split(',')[1],'base64')
  writeFileSync(new URL(`public/images/barrios/${id}.webp`,root),bytes)
  console.log(id,Math.round(bytes.length/1024)+' KB')
}
await browser.close()
