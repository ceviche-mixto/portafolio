import assert from 'node:assert/strict'
import {clashes,report,solutions} from '../src/lib/week.ts'
import {sun} from '../src/lib/sun.ts'
import {detector,sample} from '../src/scripts/voice.ts'
import {mp4} from '../src/scripts/mp4.ts'

// GRADEO: la semana inicial tiene tres cruces y todas las propuestas están limpias.
assert.equal(clashes([0,0,0,0]).length,3)
assert.match(report([0,0,0,0],'es'),/^3 cruces\. Cálculo y Física chocan el lunes 7:00\.$/)
const valid=solutions()
assert.equal(valid.length,13)
for (const pick of valid) assert.match(report(pick,'en'),/^No clashes\. Option \d+ of 13/)

// A21: altura del sol a mediodía en los dos solsticios. 90° menos la distancia entre latitud y declinación.
assert.ok(Math.abs(sun(739,'june').altitude-(90-23.44-6.77))<.05)
assert.ok(Math.abs(sun(739,'december').altitude-(90-23.44+6.77))<.05)
assert.ok(sun(300,'june').altitude<-6 && sun(1320,'december').altitude<-6)
// Por la mañana está al este; en junio, al norte de Chiclayo.
assert.ok(sun(480,'june').east*sun(1000,'june').east<0 && sun(739,'june').north>0 && sun(739,'december').north<0)

// LONDRES: la señal de ejemplo tiene cuatro frases por vuelta y el detector corta cuatro tramos.
const {ear,hear}=detector()
for (let t=0;t<13;t+=.05) { const {db,bands}=sample(t); hear(db,bands,.05) }
assert.equal(ear.segments.length,4)
for (const [i,length] of [2.6,1.6,3.2,.8].entries()) assert.ok(Math.abs(ear.segments[i]-length)<.25,'tramo '+i+': '+ear.segments[i])

// Studio: las cajas del MP4 suman el archivo y el índice apunta al primer cuadro.
const frames=[[1,2,3,4],[5,6],[7,8,9]].map((data,i)=>({data:new Uint8Array(data),key:!i}))
const file=new DataView(await mp4(frames,new Uint8Array([1,100,0,40]),1080,1080,30).arrayBuffer()), boxes={}
for (let at=0;at<file.byteLength;at+=file.getUint32(at)) boxes[String.fromCharCode(...[4,5,6,7].map(i=>file.getUint8(at+i)))]=at
assert.deepEqual(Object.keys(boxes),['ftyp','moov','mdat'])
assert.equal(file.byteLength,boxes.mdat+8+9)
const bytes=new Uint8Array(file.buffer), stco=Buffer.from(bytes).indexOf('stco')
assert.equal(file.getUint32(stco+12),boxes.mdat+8)
console.log('Demos: horario, sol, voz y MP4 correctos')
