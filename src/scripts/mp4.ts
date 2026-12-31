// Un MP4 mínimo: una pista H.264, los cuadros en orden y a ritmo fijo. Lo que llega del codificador ya viene en formato avc.
type Part = number[] | Uint8Array
const text=(s:string)=>[...s].map(c=>c.charCodeAt(0))
const u32=(...v:number[])=>v.flatMap(n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255])
const u16=(...v:number[])=>v.flatMap(n=>[n>>8&255,n&255])
function box(name:string,...parts:Part[]) {
  const size=parts.reduce((n,p)=>n+p.length,8), out=new Uint8Array(size)
  out.set(u32(size)); out.set(text(name),4)
  let at=8
  for (const p of parts) { out.set(p,at); at+=p.length }
  return out
}
const matrix=u32(0x10000,0,0,0,0x10000,0,0,0,0x40000000)

export function mp4(frames:{data:Uint8Array<ArrayBuffer>,key:boolean}[], avcC:Uint8Array, width:number, height:number, fps:number) {
  const tick=512, scale=fps*tick, n=frames.length, span=n*tick, keys=frames.flatMap((f,i)=>f.key ? [i+1] : [])
  const file=box('ftyp',text('isom'),u32(512),text('isomiso2avc1mp41'))
  const head=(offset:number)=>box('moov',
    box('mvhd',u32(0,0,0,scale,span,0x10000),u16(0x100,0),u32(0,0),matrix,u32(0,0,0,0,0,0,2)),
    box('trak',
      box('tkhd',u32(3,0,0,1,0,span,0,0),u16(0,0,0,0),matrix,u32(width<<16,height<<16)),
      box('mdia',
        box('mdhd',u32(0,0,0,scale,span),u16(0x55c4,0)),
        box('hdlr',u32(0,0),text('vide'),u32(0,0,0),[0]),
        box('minf',
          box('vmhd',u32(1),u16(0,0,0,0)),
          box('dinf',box('dref',u32(0,1),box('url ',u32(1)))),
          box('stbl',
            box('stsd',u32(0,1),box('avc1',u32(0),u16(0,1),u32(0,0,0,0),u16(width,height),u32(0x480000,0x480000,0),u16(1),Array(32).fill(0),u16(24,0xffff),box('avcC',avcC))),
            box('stts',u32(0,1,n,tick)),
            box('stss',u32(0,keys.length,...keys)),
            box('stsc',u32(0,1,1,n,1)),
            box('stsz',u32(0,0,n,...frames.map(f=>f.data.length))),
            box('stco',u32(0,1,offset)))))))
  const body=frames.reduce((sum,f)=>sum+f.data.length,8)
  return new Blob([file,head(file.length+head(0).length+8),new Uint8Array([...u32(body),...text('mdat')]),...frames.map(f=>f.data)],{type:'video/mp4'})
}
