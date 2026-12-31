import type {Language} from './site'

// Datos de ejemplo: cuatro cursos con tres secciones de dos clases por semana. Cada clase es [día, bloque].
export const days:Record<Language,string[]> = {es:['Lunes','Martes','Miércoles','Jueves','Viernes'],en:['Monday','Tuesday','Wednesday','Thursday','Friday']}
export const hours = [7,9,11,14,16]
type Slot = [number,number]
export const courses:{name:Record<Language,string>, ink:string, sections:Slot[][]}[] = [
  {name:{es:'Cálculo',en:'Calculus'},ink:'#ffba94',sections:[[[0,0],[2,0]],[[1,1],[3,1]],[[0,3],[2,3]]]},
  {name:{es:'Física',en:'Physics'},ink:'#72e2cc',sections:[[[0,0],[2,1]],[[1,1],[4,2]],[[1,3],[3,3]]]},
  {name:{es:'Código',en:'Code'},ink:'#baa2ff',sections:[[[2,1],[4,1]],[[0,3],[1,3]],[[3,1],[4,2]]]},
  {name:{es:'Datos',en:'Data'},ink:'#ffd27a',sections:[[[4,1],[1,2]],[[0,1],[3,3]],[[2,3],[3,1]]]},
]

export function clashes(pick:number[]) {
  const seen=new Map<number,number>(), found:{a:number,b:number,day:number,row:number}[]=[]
  pick.forEach((s,c)=>courses[c].sections[s].forEach(([day,row])=>{
    const key=row*5+day
    if (seen.has(key)) found.push({a:seen.get(key)!,b:c,day,row})
    else seen.set(key,c)
  }))
  return found
}
export const solutions=()=>Array.from({length:81},(_,n)=>[27,9,3,1].map(k=>Math.floor(n/k)%3)).filter(pick=>!clashes(pick).length)

// Lo que se cuenta de una elección: el primer cruce o, si no hay, qué horario forma y qué días deja libres.
export function report(pick:number[],lang:Language) {
  const es=lang==='es', bad=clashes(pick)
  if (bad.length) {
    const {a,b,day,row}=bad[0], one=courses[a].name[lang], two=courses[b].name[lang]
    return es
      ? `${bad.length===1 ? '1 cruce' : bad.length+' cruces'}. ${one} y ${two} chocan el ${days.es[day].toLowerCase()} ${hours[row]}:00.`
      : `${bad.length===1 ? '1 clash' : bad.length+' clashes'}. ${one} and ${two} overlap on ${days.en[day]} at ${hours[row]}:00.`
  }
  const valid=solutions(), n=valid.findIndex(v=>v.join()===pick.join())+1, busy=new Set(pick.flatMap((s,c)=>courses[c].sections[s].map(([day])=>day)))
  const off=days[lang].filter((_,day)=>!busy.has(day))
  return (es ? `Sin cruces. Horario ${n} de ${valid.length}` : `No clashes. Option ${n} of ${valid.length}`)+
    (off.length ? (es ? `, con ${off.join(' y ').toLowerCase()} libre.` : `, with ${off.join(' and ')} off.`) : '.')
}
