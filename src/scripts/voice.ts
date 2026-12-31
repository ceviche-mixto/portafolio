// Detector de voz por energía: sigue el ruido de fondo y abre un tramo cuando el nivel lo supera con claridad.
export interface Ear { level:number, bands:number[], speaking:boolean, segments:number[], length:number }
export function detector() {
  const ear:Ear={level:0,bands:Array(8).fill(0),speaking:false,segments:[],length:0}
  let floor=-52, quiet=0
  return {ear,hear(db:number,bands:number[],delta:number) {
    floor+=(db-floor)*(db<floor ? .25 : ear.speaking ? .0004 : .012)
    floor=Math.min(-28,Math.max(-72,floor))
    const loud=db>floor+11 && db>-58
    ear.level+=(Math.min(1,Math.max(0,(db-floor-4)/30))-ear.level)*(loud ? .45 : .18)
    ear.bands=ear.bands.map((v,i)=>v+(bands[i]-v)*(bands[i]>v ? .55 : .16))
    quiet=loud ? 0 : quiet+delta
    if (loud && !ear.speaking) { ear.speaking=true; ear.length=0 }
    if (ear.speaking) ear.length+=delta
    // Se espera casi medio segundo antes de cerrar, para no partir una frase en cada pausa.
    if (ear.speaking && quiet>.45) {
      ear.speaking=false
      if (ear.length-quiet>.25) ear.segments.push(ear.length-quiet)
    }
    return ear
  }}
}

// Frases inventadas con cadencia de habla: sílabas dentro de tramos, y silencios entre ellos.
const phrases=[[.5,3.1],[4.1,5.7],[7.0,10.2],[11.0,11.8]], loop=13
export function sample(time:number) {
  const t=time%loop, on=phrases.some(([a,b])=>t>a && t<b), syllable=Math.abs(Math.sin(t*8.7+Math.sin(t*2.1)))**.7*(.62+.38*Math.sin(t*3.7+1))
  return {db:on ? -42+30*syllable : -60+2*Math.sin(t*31),
    bands:Array.from({length:8},(_,i)=>on ? Math.max(0,syllable*(.55+.45*Math.sin(t*(3.1+i*.9)+i*2.2))*(1.1-i*.07)) : .02)}
}
