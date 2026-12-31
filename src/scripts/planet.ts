// Planeta en WebGL2 sin librerías. La malla y su luz vienen horneadas de motion/planeta;
// aquí se mueven las piezas vivas y se decide qué parte se ve como código y cuál compilada.
export type M = Float32Array
export type V = [number,number,number]

const mul = (a:M,b:M) => {
  const r=new Float32Array(16)
  for (let c=0;c<16;c+=4) for (let f=0;f<4;f++) r[c+f]=a[f]*b[c]+a[4+f]*b[c+1]+a[8+f]*b[c+2]+a[12+f]*b[c+3]
  return r
}
export const move = (x:number,y:number,z:number) => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1])
export const size = (x:number,y=x,z=x) => new Float32Array([x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1])
export const rotX = (a:number) => { const c=Math.cos(a),s=Math.sin(a); return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]) }
export const rotY = (a:number) => { const c=Math.cos(a),s=Math.sin(a); return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]) }
export const rotZ = (a:number) => { const c=Math.cos(a),s=Math.sin(a); return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]) }
export const chain = (...m:M[]) => m.reduce(mul)
const apply = (m:M,x:number,y:number,z:number) => [0,1,2].map(i=>m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i])
export const clamp = (x:number,a=0,b=1) => Math.max(a,Math.min(b,x))
export const smooth = (a:number,b:number,x:number) => { const t=clamp((x-a)/(b-a)); return t*t*(3-2*t) }
// Inversa de un giro con escala uniforme y traslado, lo único que usan los pivotes.
const undo = (m:M) => {
  const k=1/(m[0]**2+m[1]**2+m[2]**2), r=new Float32Array(16)
  for (let i=0;i<3;i++) for (let j=0;j<3;j++) r[j*4+i]=m[i*4+j]*k
  for (let i=0;i<3;i++) r[12+i]=-(r[i]*m[12]+r[4+i]*m[13]+r[8+i]*m[14])
  r[15]=1
  return r
}

// Color de pantalla a luz.
export const ink = (hex:number) => [hex>>16,hex>>8&255,hex&255].map(v=>(v/255)**2.2)

interface Part { n:string, p:number, b:number, o?:1, i:number, c:number, m:M }
interface World { parts:Part[], halos:number[][], tramos:number[][], marcos:Record<string,M>, q:number, m0:number, m1:number, vertices:ArrayBuffer, count:number, indices:Uint32Array }

// Cede el hilo entre tramo y tramo: la portada no pierde cuadros mientras se lee la malla.
const breathe = (ms=0) => new Promise<void>(done=>setTimeout(done,ms))

async function unzip(source:Promise<Response>) {
  const response=await source
  if (!response.ok) throw new Error('planeta: '+response.status)
  return new Uint8Array(await new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
async function load(source:Promise<Response>):Promise<World> {
  const bytes=await unzip(source)
  const view=new DataView(bytes.buffer)
  const length=view.getUint32(0,true)
  const head=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+length)))
  let at=4+length
  const count=view.getUint32(at,true), total=view.getUint32(at+4,true)
  at+=8
  // 20 bytes por vértice: posición y barrio, normal y oclusión, color y brillo, farolas y emisión.
  const vertices=new ArrayBuffer(count*20)
  const words=new Int16Array(vertices), chars=new Uint8Array(vertices)
  for (let c=0;c<4;c++) {
    for (let i=0,v=0;i<count;i++) { v=v+(bytes[at+i]|bytes[at+count+i]<<8)<<16>>16; words[i*10+c]=v }
    at+=2*count
    await breathe()
  }
  for (let c=8;c<20;c++) { for (let i=0,v=0;i<count;i++) { v=v+bytes[at+i]&255; chars[i*20+c]=v } at+=count; await breathe() }
  const indices=new Uint32Array(total)
  for (let i=0,top=0;i<total;i++) {
    const back=bytes[at+i]|bytes[at+total+i]<<8|bytes[at+2*total+i]<<16
    indices[i]=top-back
    if (!back) top++
    if (i%180000===179999) await breathe()
  }
  return {...head,parts:head.piezas.map((p:Part)=>({...p,m:new Float32Array(p.m)})),marcos:Object.fromEntries(Object.entries<number[]>(head.marcos).map(([n,m])=>[n,new Float32Array(m)])),vertices,count,indices}
}

const sceneVertex=`#version 300 es
layout(location=0) in vec4 aPos;
layout(location=1) in vec4 aNormal;
layout(location=2) in vec4 aBase;
layout(location=3) in vec4 aLamp;
layout(location=4) in vec3 aBare;
uniform mat4 uModel,uView;
uniform float uScale,uLamps[7],uLive;
uniform vec2 uRange;
uniform vec3 uTint;
out vec3 vPos,vNormal,vBase,vLamp,vLocal,vBare;
out vec3 vMat;
void main() {
  vec4 p=uModel*vec4(aPos.xyz/uScale,1.);
  vPos=p.xyz; vLocal=aPos.xyz/uScale;
  vNormal=mat3(uModel)*aNormal.xyz;
  float d=aPos.w/1000., f=fract(d);
  int i=int(d);
  float lamp=mix(uLamps[i%6],uLamps[(i+1)%6],smoothstep(.25,.75,f));
  vMat=vec3(aBase.a,aNormal.w,aLamp.a*8.*(.25+.75*lamp));
  vBase=aBase.rgb*aBase.rgb*(uLive>.5||aLamp.a>0. ? 1. : uRange.x)*uTint;
  vBare=uLive>.5||aLamp.a>0. ? vBase : aBare*aBare;
  vLamp=aLamp.rgb*aLamp.rgb*uRange.y*lamp;
  gl_Position=uView*p;
}`
const sceneFragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos,vNormal,vBase,vLamp,vLocal,vBare;
in vec3 vMat;
uniform vec3 uEye,uKey,uRim,uUp,uFoot,uMoon,uSun,uSunInk,uSkyInk;
uniform float uLive,uShade,uDay,uSoft;
uniform mat4 uLight;
uniform sampler2D uFelt;
uniform sampler2DShadow uShadow;
out vec4 color;
const vec2 disk[8]=vec2[8](vec2(-.33,-.84),vec2(.55,-.62),vec2(-.92,-.18),vec2(.12,-.16),vec2(.94,.08),vec2(-.42,.42),vec2(.41,.66),vec2(-.18,.95));
// Parte de la luz que llega: 1 a pleno sol o luna, 0 en sombra.
float reaches(vec3 n) {
  if (uShade<=0.) return 1.;
  vec3 q=(uLight*vec4(vPos+n*.006,1.)).xyz;
  vec2 edge=min(q.xy,1.-q.xy);
  float s=0.;
  for (int i=0;i<8;i++) s+=texture(uShadow,vec3(q.xy+disk[i]*uSoft,q.z));
  return mix(1.,s*.125,uShade*smoothstep(0.,.05,min(edge.x,edge.y)));
}
// Curva que conserva el tono: las luces cálidas no viran al amarillo.
vec3 tone(vec3 x) { x*=1.55; vec3 t=x/(1.+x); t=mix(x/(1.+dot(x,vec3(.25,.60,.15))),t,t); return clamp(t*t*(1.6-.6*t)*1.22+t*.10,0.,1.); }
void main() {
  vec3 n=normalize(vNormal), v=normalize(uEye-vPos);
  if (!gl_FrontFacing && dot(n,v)<0.) n=-n;
  float gloss=vMat.x, ao=vMat.y;
  vec3 w=abs(n); w/=w.x+w.y+w.z;
  vec3 q=vLocal*2.7;
  float felt=dot(w,vec3(texture(uFelt,q.zy).r,texture(uFelt,q.xz).r,texture(uFelt,q.xy).r))*2.-1.;
  float grain=1.+felt*.42*(1.-gloss);
  vec3 c;
  float s=reaches(n), f=pow(1.-max(dot(n,v),0.),4.);
  if (vMat.z>0.) c=vBase*vMat.z*(.8+.2*max(dot(n,v),0.));
  else {
    vec3 sky=mix(vec3(.20,.15,.30),vec3(.48,.42,.92),.5+.5*dot(n,uUp));
    c=vBase*grain*(uLive>.5 ? (sky*ao+vec3(1.18,1.08,1.42)*max(dot(n,uKey),0.)*(.35+.65*ao)*s+vec3(2.1,.92,.46)*max(dot(n,uRim),0.)*ao)*.84
      : vec3(.80)*(1.-.62*(1.-s)*smoothstep(-.1,.5,dot(n,uMoon))));
    c+=vLamp*grain;
    float shine=pow(max(dot(n,normalize(v+uKey)),0.),mix(12.,110.,gloss*gloss));
    c+=(vec3(1.2,1.1,1.5)*shine*gloss*gloss*1.5+vec3(.52,.44,.95)*f*(.18+.6*gloss))*ao*ao;
    c+=vec3(1.7,.72,.42)*pow(max(dot(n,uRim),0.),2.)*f*ao*1.4;
    vec3 d=vPos-uFoot;
    if (uLive<.5) c*=1.-.62*(1.-uShade)*exp(-dot(d,d)*vec3(1.)*130.);
  }
  // De día manda el sol: el color sin luz horneada, sombra en vivo y los cristales reflejan el cielo.
  if (uDay>0.) {
    float sun=max(dot(n,uSun),0.)*s;
    vec3 dome=uSkyInk*(.55+.45*dot(n,uUp))+uSunInk*vec3(.50,.40,.30)*.10*(.5-.5*dot(n,uUp));
    vec3 day=vBare*grain*(dome*(.25+.75*ao)+uSunInk*sun);
    day+=uSunInk*pow(max(dot(n,normalize(v+uSun)),0.),mix(14.,120.,gloss*gloss))*gloss*gloss*.7*s+uSkyInk*f*(.10+.5*gloss)*ao;
    if (vMat.z>0.) day=vBare*(.10*uSkyInk+.42*uSunInk*sun)+uSkyInk*(.16+.8*f);
    c=mix(c,day,uDay);
  }
  color=vec4(pow(tone(c),vec3(1./2.2)),1.);
}`
const shadowVertex=`#version 300 es
layout(location=0) in vec4 aPos;
uniform mat4 uModel,uLight;
uniform float uScale;
void main() { gl_Position=uLight*(uModel*vec4(aPos.xyz/uScale,1.)); }`
const shadowFragment=`#version 300 es
void main() {}`
const haloVertex=`#version 300 es
layout(location=0) in vec4 aHalo;
layout(location=1) in vec4 aTint;
uniform mat4 uModel,uView;
uniform vec3 uRight,uTop,uEye;
uniform float uLamps[7];
out vec3 vTint;
out vec2 vAt;
void main() {
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec3 p=(uModel*vec4(aHalo.xyz,1.)).xyz;
  p+=normalize(uEye-p)*.05+(uRight*c.x+uTop*c.y)*aHalo.w;
  vAt=c; vTint=aTint.rgb*uLamps[int(aTint.w)];
  gl_Position=uView*vec4(p,1.);
}`
const haloFragment=`#version 300 es
precision mediump float;
in vec3 vTint; in vec2 vAt; out vec4 color;
void main() { float d=max(0.,1.-length(vAt)); color=vec4(vTint*(.42*d*d*d+.5*pow(d,9.)),0.); }`
const flatVertex=`#version 300 es
out vec2 vAt;
void main() { vAt=vec2(gl_VertexID<<1&2,gl_VertexID&2); gl_Position=vec4(vAt*2.-1.,0.,1.); }`
const flatFragment=`#version 300 es
precision highp float;
in vec2 vAt; out vec4 color;
uniform sampler2D uScene,uGlyphs;
uniform vec2 uSize,uCell;
uniform float uTime,uSolid,uFade,uFloor,uRoof,uGlyphCount,uSpan;
uniform vec3 uLens,uEdge,uAir;
uniform vec2 uFocus;
uniform vec3 uInk[5];
// Junto al texto el planeta se apaga; uEdge: lado, límite y fuerza.
float clear(vec2 p) { return mix(1.,smoothstep(uEdge.y,uEdge.y-.10,uEdge.x*(p.x-.5)),uEdge.z)*smoothstep(uFloor,uFloor+.09,p.y)*smoothstep(1.-uRoof*.5,1.-uRoof-.02,p.y); }
float hash(vec2 p) { p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main() {
  vec4 solid=texture(uScene,vAt);
  vec2 px=vAt*uSize, cell=floor(px/uCell), mid=(cell+.5)*uCell;
  float rnd=hash(cell), beat=hash(cell+floor(uTime*3.+rnd*7.));
  // Compilado cerca del barrio activo; el resto sigue siendo código.
  vec2 d=(mid-uFocus)/uSpan;
  float reach=length(d*vec2(1.,.92));
  float m=smoothstep(.16,-.05,reach-uSolid*(.90)+(rnd-.5)*.17+.012*sin(uTime*1.7+rnd*30.));
  float lens=uLens.z>0. ? smoothstep(uLens.z,uLens.z*.72,length(mid-uLens.xy)+(rnd-.5)*uLens.z*.3) : 0.;
  // La lente traduce en los dos sentidos: enseña el código de lo compilado y compila lo que aún es código.
  float raw=lens*m;
  m=mix(m,1.-m,lens);
  float fade=uFade*clear(vAt);
  // Aire: la silueta desenfocada tiñe el cielo de alrededor.
  vec4 air=vec4(uAir*pow(textureLod(uScene,vAt,5.).a,1.4)*(1.-solid.a)*fade,0.);
  if (m>.995) { color=solid*fade+air; return; }
  vec4 a=textureLod(uScene,mid/uSize,log2(uCell.x*1.15));
  float light=dot(a.rgb,vec3(.30,.55,.15));
  // La exponencial comprime las luces: una fachada blanca sigue leyéndose como código.
  float shade=clamp(1.-exp(-1.65*pow(light/max(.35,a.a),1.12-.42*raw))+(beat-.5)*.1,0.,.999);
  float index=floor(shade*uGlyphCount);
  vec2 g=fract(px/uCell);
  float glyph=texture(uGlyphs,vec2((index+g.x)/uGlyphCount,1.-g.y)).r;
  float k=shade*4.; int i=int(k);
  vec3 ink=mix(uInk[i],uInk[min(i+1,4)],fract(k));
  vec3 hue=a.rgb/max(.05,max(a.r,max(a.g,a.b)));
  ink=mix(ink,hue*(.45+.75*shade),.58)*(.62+.42*shade)*(1.+raw*.5*(1.-shade));
  float cover=smoothstep(.12,.5,a.a);
  vec4 code=vec4(vec3(.022,.019,.059)+a.rgb*(.13+.10*raw)*(1.-.7*light)+ink*glyph,1.)*cover;
  code.a=cover*(.72+.28*glyph);
  code+=vec4(solid.rgb*(1.-solid.a),0.)*.6;
  color=mix(code,solid,step(.5,m+(rnd-.5)*.5*(1.-abs(2.*m-1.))))*fade+air;
}`

// Encuadre: a qué altura se mira, desde dónde y en qué punto del lienzo cae.
export interface Shot {
  unit:number               // píxeles por radio del planeta
  x:number, y:number        // píxeles del lienzo donde queda el punto mirado
  aim:number, side?:number  // altura de ese punto y cuánto se aparta a la derecha, en radios
  away:number               // distancia de la cámara, en radios
  lift:number, around:number  // elevación y giro, en radianes
}
export const REACH=1.62   // media altura del encuadre de la portada, en radios del planeta
export const HOME={aim:.44,away:7.4,lift:.27,around:0}   // la cámara de la portada
export interface Prop { part:string, m:M, tint?:number[] }   // m, dentro de su marco
export interface Pose {
  time:number       // segundos
  turn:number       // barrio de arriba, con decimales entre uno y otro
  speed:number      // barrios por segundo, con signo
  solid:number      // 0 todo código, 1 compilado
  fade:number
  lamps:number[]    // farolas de cada barrio
  since:number      // segundos desde la llegada
  stand:number      // ángulo del muñeco respecto a lo alto, en radianes
  x:number, y:number            // puntero respecto al centro, -1..1
  lens:V            // en píxeles de la página dentro del lienzo; radio 0, sin lente
  edge:V            // lado del texto (-1, 1), dónde empieza (fracción del ancho) y fuerza
  floor:number      // altura bajo la que se desvanece, desde el pie del lienzo (0..1)
  roof?:number      // lo mismo por arriba, bajo la cabecera
  shot:Shot
  shade?:number     // fuerza de la sombra de lo que se mueve; sin ella no se dibuja
  joy?:number       // segundos desde la última celebración
  acts?:Record<string,M>        // movimiento propio de una pieza, en vez del suyo
  props?:Record<string,Prop[]>  // piezas repetidas, por marco
  air?:number[]     // color del aire alrededor del planeta
  deal?:number      // tablero sin props: 0, el de la portada; 1, la partida con la que abre la ficha
  day?:{light:number, sun:V, ink:number[], sky:number[]}   // sol en vivo; light 0 deja la noche horneada
}

// Tablero de la portada: figuras grandes que se leen de lejos. Pieza, columna, fila y tamaño.
const posed=[[11,3,0,.150],[10,5,1,.140],[9,0,0,.125],[9,7,0,.125],[8,1,1,.125],[6,2,2,.11],[6,4,2,.11],[6,6,2,.11],[4,1,6,.125],[0,4,5,.10],[0,6,6,.10],[0,3,7,.10],[3,7,7,.11]]
export const CELL=.056
export const cell=(file:number,row:number):V=>[(file-3.5)*CELL,0,(row-3.5)*CELL]
export const piece=(kind:number,[x,y,z]:V,s:number):Prop=>({part:'pieza'+kind,m:chain(move(x,y,z),rotY(kind>5?Math.PI:0),size(s))})
// La partida de la ficha: la última jugada de la Ópera, con las figuras a su tamaño.
export const OPERA='1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 w k - 0 17', MAN=.066
const opera=OPERA.split(' ')[0].split('/').flatMap((line,row)=>[...line.replace(/\d/g,n=>'.'.repeat(+n))].flatMap((c,file)=>c==='.' ? [] : [['PNBRQKpnbrqk'.indexOf(c),file,row]]))
// Horario de la portada: cinco días por cinco bloques; cada letra es un curso.
export const hues=[0xffba94,0x72e2cc,0xbaa2ff,0xffd27a,0xff8fb0].map(ink), dim=ink(0x3d3374).map(v=>v*.55)
export const tile=(day:number,row:number,tint:number[],pop=1):Prop=>({part:'luz',tint,m:chain(move((day-2)*.036,.047-row*.0235,0),size(.031*pop,.019*pop,.007*pop),move(0,-.5,0))})
// Una línea impresa en el recibo gigante, que se curva: fila, dónde empieza, ancho y tinta.
export const print=(row:number,x:number,w:number,tint:number[],tall=.007):Prop=>{
  const y=.078-row*.0165
  return {part:'luz',tint,m:chain(move(x+w/2,y,.0035+.021*(1-(y/.105)**2)),rotX(3.8*y),size(w,tall,.003),move(0,-.5,0))}
}
const week='1.2.3 14.2. .453. 5.1.4 ..2.1'.split(' ').flatMap((row,r)=>[...row].map((c,d)=>tile(d,r,c==='.'?dim:hues[+c-1])))

// Si los cuadros tardan de más, se dibuja con menos píxeles mientras eso los acelere. Si no los acelera,
// el freno está en otra parte y se devuelve la nitidez.
export function tuner(apply:(quality:number)=>void) {
  let quality=1, frames=0, spent=0, slow=0, settled=false
  return (lapse:number)=>{
    if (settled) return
    spent+=Math.min(lapse,.4)
    if (++frames<100 && spent<3) return
    const mean=spent/frames
    frames=spent=0
    if (slow && mean>slow*.88) { quality/=.75; settled=true }
    else if (mean>.0225 && quality>.45) { slow=mean; quality*=.75 }
    else return
    apply(quality)
  }
}
// Ritmo de un viaje: un tirón suelto no adelanta la cámara, pero un equipo lento pierde cuadros en vez de alargarlo.
export function pacer() {
  let debt=0
  return (lapse:number)=>{ const used=Math.min(lapse,debt>.4 ? .3 : .05); debt+=lapse-used; return used }
}

export async function planet(canvas:HTMLCanvasElement, source=fetch('/planeta.bin')) {
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'high-performance'})
  if (!gl) return
  const world=await load(source)

  function program(vertex:string,fragment:string) {
    const p=gl!.createProgram()!
    for (const [type,source] of [[gl!.VERTEX_SHADER,vertex],[gl!.FRAGMENT_SHADER,fragment]] as const) {
      const s=gl!.createShader(type)!
      gl!.shaderSource(s,source); gl!.compileShader(s); gl!.attachShader(p,s)
    }
    gl!.linkProgram(p)
    return p
  }
  function ready(p:WebGLProgram) {
    if (!gl!.getProgramParameter(p,gl!.LINK_STATUS) && !gl!.isContextLost())
      throw new Error(gl!.getAttachedShaders(p)?.map(s=>gl!.getShaderInfoLog(s)).join('\n') || 'shader')
    const at=(name:string)=>gl!.getUniformLocation(p,name)
    const names:Record<string,WebGLUniformLocation|null>={}
    for (let i=gl!.getProgramParameter(p,gl!.ACTIVE_UNIFORMS);i--;) { const n=gl!.getActiveUniform(p,i)!.name; names[n.replace('[0]','')]=at(n) }
    return {p,u:names}
  }
  const programs=[program(sceneVertex,sceneFragment),program(haloVertex,haloFragment),program(flatVertex,flatFragment),program(shadowVertex,shadowFragment)]
  const parallel=gl.getExtension('KHR_parallel_shader_compile')
  while (parallel && !gl.isContextLost() && !programs.every(p=>gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR))) await breathe(30)
  const [scene,glow,flat,dark]=programs.map(ready)

  const mesh=gl.createVertexArray()
  gl.bindVertexArray(mesh)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,world.vertices,gl.STATIC_DRAW)
  gl.vertexAttribPointer(0,4,gl.SHORT,false,20,0)
  gl.vertexAttribPointer(1,4,gl.BYTE,true,20,8)
  gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,20,12)
  gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,20,16)
  for (let i=0;i<4;i++) gl.enableVertexAttribArray(i)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,world.indices,gl.STATIC_DRAW)
  const halos=gl.createVertexArray()
  gl.bindVertexArray(halos)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(world.halos.flat()),gl.STATIC_DRAW)
  for (let i=0;i<2;i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16); gl.vertexAttribDivisor(i,1) }
  const empty=gl.createVertexArray()

  function texture(width:number,height:number,data:Uint8Array|HTMLCanvasElement,repeat:boolean) {
    const t=gl!.createTexture()
    gl!.bindTexture(gl!.TEXTURE_2D,t)
    if (data instanceof Uint8Array) gl!.texImage2D(gl!.TEXTURE_2D,0,gl!.R8,width,height,0,gl!.RED,gl!.UNSIGNED_BYTE,data)
    else gl!.texImage2D(gl!.TEXTURE_2D,0,gl!.R8,gl!.RED,gl!.UNSIGNED_BYTE,data)
    gl!.generateMipmap(gl!.TEXTURE_2D)
    gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_MIN_FILTER,gl!.LINEAR_MIPMAP_LINEAR)
    for (const w of [gl!.TEXTURE_WRAP_S,gl!.TEXTURE_WRAP_T]) gl!.texParameteri(gl!.TEXTURE_2D,w,repeat?gl!.REPEAT:gl!.CLAMP_TO_EDGE)
    return t
  }
  // Fieltro: fibras cortas en todas direcciones, repetidas sin costura.
  const side=256, fibres=new Float32Array(side*side)
  let seed=7
  const random=()=>(seed=Math.imul(seed^seed>>>15,2246822519)+3266489917|0,(seed>>>0)/4294967296)
  for (let i=0;i<5200;i++) {
    let x=random()*side,y=random()*side,a=random()*7
    const light=random()-.5
    for (let j=0;j<16;j++) { fibres[(y&255)*side+(x&255)]+=light; x+=Math.cos(a)+side; y+=Math.sin(a)+side; a+=random()*.5-.25 }
  }
  const felt=texture(side,side,Uint8Array.from(fibres,v=>clamp(.5+v*.42)*255),true)

  // Sombra de lo que se mueve (y de todo, cuando hay sol), vista desde la luz.
  const side2=1536, veil=gl.createFramebuffer(), shadow=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,shadow)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,side2,side2)
  for (const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D,k,v)
  gl.bindFramebuffer(gl.FRAMEBUFFER,veil)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0)

  // El color sin luz solo hace falta donde sale el sol.
  async function dawn(source=fetch('/planeta-dia.bin')) {
    const bytes=await unzip(source), count=new DataView(bytes.buffer).getUint32(0,true), bare=new Uint8Array(world.count*4).fill(255)
    for (let c=0;c<3;c++) { for (let i=0,v=0,at=4+c*count;i<count;i++) { v=v+bytes[at+i]&255; bare[i*4+c]=v } await breathe() }
    if (gl!.isContextLost()) return
    gl!.bindVertexArray(mesh)
    gl!.bindBuffer(gl!.ARRAY_BUFFER,gl!.createBuffer())
    gl!.bufferData(gl!.ARRAY_BUFFER,bare,gl!.STATIC_DRAW)
    gl!.vertexAttribPointer(4,3,gl!.UNSIGNED_BYTE,true,4,0)
    gl!.enableVertexAttribArray(4)
    gl!.bindVertexArray(null)
  }

  const ramp=' .:-=+*x%#8@'
  let glyphs:WebGLTexture|null=null
  let targets:{ms:WebGLFramebuffer,out:WebGLFramebuffer,color:WebGLTexture,gone:()=>void}|undefined
  let width=0,height=0,ratio=1,mark=[7,10]

  function resize(w:number,h:number,dpr:number,step:number) {
    ratio=dpr
    width=Math.round(w*dpr); height=Math.round(h*dpr)
    canvas.width=width; canvas.height=height
    mark=[Math.round(step*dpr),Math.round(step*1.44*dpr)]
    const atlas=document.createElement('canvas')
    atlas.width=mark[0]*ramp.length; atlas.height=mark[1]
    const c=atlas.getContext('2d')!
    c.fillStyle='#000'; c.fillRect(0,0,atlas.width,atlas.height)
    c.fillStyle='#fff'; c.textAlign='center'; c.font='bold '+mark[1]*1.02+'px monospace'
    for (let i=0;i<ramp.length;i++) c.fillText(ramp[i],(i+.5)*mark[0],mark[1]*.80,mark[0]*1.1)
    if (glyphs) gl!.deleteTexture(glyphs)
    glyphs=texture(0,0,atlas,false)
    targets?.gone()
    const color=gl!.createTexture()!, ms=gl!.createFramebuffer()!, out=gl!.createFramebuffer()!
    const paint=gl!.createRenderbuffer(), depth=gl!.createRenderbuffer(), samples=Math.min(4,gl!.getParameter(gl!.MAX_SAMPLES))
    gl!.bindTexture(gl!.TEXTURE_2D,color)
    gl!.texStorage2D(gl!.TEXTURE_2D,Math.min(6,1+Math.floor(Math.log2(Math.max(width,height)))),gl!.RGBA8,width,height)
    gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_MIN_FILTER,gl!.LINEAR_MIPMAP_LINEAR)
    for (const s of [gl!.TEXTURE_WRAP_S,gl!.TEXTURE_WRAP_T]) gl!.texParameteri(gl!.TEXTURE_2D,s,gl!.CLAMP_TO_EDGE)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER,out)
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER,gl!.COLOR_ATTACHMENT0,gl!.TEXTURE_2D,color,0)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER,ms)
    for (const [buffer,format,slot] of [[paint,gl!.RGBA8,gl!.COLOR_ATTACHMENT0],[depth,gl!.DEPTH_COMPONENT24,gl!.DEPTH_ATTACHMENT]] as const) {
      gl!.bindRenderbuffer(gl!.RENDERBUFFER,buffer)
      gl!.renderbufferStorageMultisample(gl!.RENDERBUFFER,samples,format,width,height)
      gl!.framebufferRenderbuffer(gl!.FRAMEBUFFER,slot,gl!.RENDERBUFFER,buffer)
    }
    targets={ms,out,color,gone(){ gl!.deleteTexture(color); gl!.deleteFramebuffer(ms); gl!.deleteFramebuffer(out); gl!.deleteRenderbuffer(paint); gl!.deleteRenderbuffer(depth) }}
  }

  const {parts,marcos}=world
  const find=(name:string)=>parts.findIndex(p=>p.n===name)
  const board=marcos.tablero, base=chain(undo(parts[find('robot0')].m),board)

  // Giros del brazo para dejar la pinza, cerrada o abierta, en un punto del tablero.
  function arm([px,py,pz]:V,grip:number):Record<string,M> {
    const [x,y,z]=apply(base,px,py+.062,pz)
    const l1=.36,l2=.34, r=Math.hypot(x,z), h=y-.10, d=clamp(Math.hypot(r,h),.06,l1+l2-.002)
    const elbow=Math.acos(clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1)), lead=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1))
    const up=Math.atan2(h,r)+lead, one=up-Math.PI/2, two=elbow-Math.PI
    return {robot0:rotY(Math.atan2(-z,x)),robot1:rotZ(one),robot2:rotZ(two),robot3:rotZ(-one-two-Math.PI),
      dedo0:rotZ(.34*(1-grip)),dedo1:rotZ(-.34*(1-grip))}
  }
  // Llevar una pieza de una casilla a otra: s va de 0 a 1 y hold es la altura por donde la coge.
  function carry(from:V,to:V,s:number,hold:number):{at:V,acts:Record<string,M>} {
    const go=smooth(.38,.64,s), lift=smooth(.26,.38,s)*(1-smooth(.64,.76,s)), near=smooth(.02,.20,s)*(1-smooth(.82,.98,s))
    const at=from.map((v,i)=>v+(to[i]-v)*go) as V
    at[1]+=.13*lift
    const rest:V=[.03,.40,-.10], tip=rest.map((v,i)=>v+(at[i]+(i===1 ? hold : 0)-v)*near) as V
    tip[1]+=.10*(1-smooth(.12,.24,s)*(1-smooth(.78,.90,s)))*near
    return {at,acts:arm(tip,smooth(.22,.27,s)*(1-smooth(.75,.80,s)))}
  }

  function motion(name:string,s:Pose):M {
    const t=s.time, now=new Date(), minutes=now.getMinutes()+now.getSeconds()/60
    if (name.endsWith('hora')) return rotZ(-(now.getHours()%12+minutes/60)/12*2*Math.PI)
    if (name.endsWith('minuto')) return rotZ(-minutes/60*2*Math.PI)
    if (name==='birrete') { const j=s.since<1.6 ? s.since/1.15 : (t%9)/1.15; const up=j<1 ? 4*j*(1-j) : 0; return chain(move(0,.17*up,0),rotY(up ? j*2*Math.PI : 0)) }
    if (name==='lector') return move(.142*Math.sin(t*1.7),0,0)
    if (name==='burger') return chain(move(0,.006*Math.sin(t*2),0),rotY(t*.8))
    if (name==='claqueta') { const j=s.since<2 ? s.since : 2+t%7; const open=j<.7 ? .5 : j<.82 ? .5*(1-(j-.7)/.12) : j<1.2 ? .05*Math.exp(-(j-.82)*9)*Math.abs(Math.sin((j-.82)*40)) : .5*smooth(1.2,2.1,j); return rotZ(open) }
    if (name.startsWith('bobina')) return rotZ(t*(name==='bobina1'?1.5:1.25))
    if (name==='compas') return rotY(t*.42)
    if (name.startsWith('eq')) { const i=+name.slice(2); const v=.5+.5*Math.sin(t*(2.1+i*.37)+i*1.9)*Math.cos(t*(1.3+i*.21)+i); return size(1,.12+.26*v,1) }
    if (name==='camara') return rotY(clamp(s.x,-1,1)*.3)
    return size(1)
  }

  let step=0, yaw=0, before=0
  function hero(name:string,s:Pose):M {
    const pace=clamp(Math.abs(s.speed)*2.4), t=s.time, joy=s.joy ?? 9
    const cheer=joy<1.5 ? smooth(0,.12,joy)*(1-smooth(1.25,1.5,joy)) : 0, hop=joy<1.26 ? Math.abs(Math.sin(joy/.42*Math.PI)) : 0
    const swing=Math.sin(step)*pace
    if (name==='yo') {
      const lean=.33*.5
      return chain(rotZ(-s.stand),rotX(.33),move(0,1.0135,0),rotX(lean-.33),rotY(yaw),rotX(.10*pace),
        move(0,Math.abs(Math.cos(step))*.009*pace+.0025*Math.sin(t*2.2)*(1-pace)+.075*hop*cheer,0),size(1.18),rotZ(.03*swing))
    }
    if (name==='yo-cabeza') return chain(rotY(clamp(s.x*.75-yaw*.25,-.7,.7)),rotX(clamp(s.y*.32,-.3,.35)),rotZ(.07*Math.sin(t*1.1)+.04*swing))
    if (name==='yo-brazo') {
      const hello=Math.max(cheer,(1-pace)*(s.since<2.6 ? smooth(.2,.55,s.since)*(1-smooth(2.1,2.6,s.since)) : 0))
      return chain(rotZ(-hello*(2.35+.28*Math.sin(t*11))-.10),rotX(-swing*.95*(1-hello)))
    }
    if (name==='yo-pierna1') return rotX(swing*.85)
    if (name==='yo-pierna2') return rotX(-swing*.85)
    return size(1)
  }

  interface Job { m:M, i:number, c:number, b?:number, live?:1, tint?:number[], loose?:1 }
  const white=[1,1,1], moon=(l=>[-.5/l,.8/l,.66/l] as V)(Math.hypot(.5,.8,.66))
  let seen:{view:M,spin:M}|undefined

  function render(s:Pose) {
    if (!targets || !width || gl!.isContextLost()) return
    const {shot}=s, delta=clamp(s.time-before,0,.1); before=s.time
    step+=delta*(3+Math.abs(s.speed)*9)*Math.sign(s.speed||1)*clamp(Math.abs(s.speed)*5)
    const target=Math.abs(s.speed)>.06 ? Math.sign(s.speed)*1.25 : 0
    yaw+=(target-yaw)*(1-Math.exp(-delta*9))

    // Cámara: algo por encima del horizonte y con un leve giro que sigue al puntero.
    const lift=shot.lift-s.y*.05, around=shot.around+s.x*.13, away=shot.away
    const aim=[shot.side ?? 0,shot.aim,0]
    const eye=[aim[0]+away*Math.sin(around)*Math.cos(lift),aim[1]+away*Math.sin(lift),away*Math.cos(around)*Math.cos(lift)]
    const f=eye.map((v,i)=>(aim[i]-v)/away), rl=Math.hypot(f[2],f[0])
    const right=[-f[2]/rl,0,f[0]/rl], top=[right[1]*f[2]-right[2]*f[1],right[2]*f[0]-right[0]*f[2],right[0]*f[1]-right[1]*f[0]]
    const look=new Float32Array([right[0],top[0],-f[0],0, right[1],top[1],-f[1],0, right[2],top[2],-f[2],0,
      -right.reduce((a,v,i)=>a+v*eye[i],0),-top.reduce((a,v,i)=>a+v*eye[i],0),f.reduce((a,v,i)=>a+v*eye[i],0),1])
    const near=Math.max(.25,away-2.8),far=away+2.8,w=width/ratio,h=height/ratio
    const lens=new Float32Array([2*shot.unit*away/w,0,0,0, 0,2*shot.unit*away/h,0,0, 1-2*shot.x/w,2*shot.y/h-1,-(far+near)/(far-near),-1, 0,0,-2*far*near/(far-near),0])
    const view=mul(lens,look), spin=rotZ(s.turn*Math.PI/3)
    seen={view,spin}

    // Qué se dibuja: la malla fija por barrios, las piezas vivas y las que se repiten.
    const close=away<6, jobs:Job[]=[], placed:M[]=[]
    if (close) world.tramos.forEach(([i,c],b)=>{ if (b===6 || Math.abs(((s.turn-b)%6+9)%6-3)<1.8) jobs.push({m:spin,i,c}) })
    const props:Record<string,Prop[]>={horario:week,...s.props}, acts:Record<string,M>={}
    if (!props.tablero) {
      const back=Math.floor(s.time/9)%2, a=cell(3,5), b=cell(5,4), deal=s.deal ?? 0, big=1-smooth(0,.45,deal), real=smooth(.4,1,deal)
      const jump=carry(back ? b : a,back ? a : b,deal===1 ? 0 : clamp(s.time%9/5.4),.15)
      props.tablero=[...big ? [...posed.map(([kind,file,row,size])=>piece(kind,cell(file,row),size*big)),piece(1,jump.at,.135*big)] : [],
        ...real ? opera.map(([kind,file,row])=>piece(kind,cell(file,row),MAN*real)) : []]
      Object.assign(acts,jump.acts)
    }
    Object.assign(acts,s.acts)
    parts.forEach((part,i)=>{
      if (part.o) return
      const mine=part.n.startsWith('yo')
      placed[i]=i===0 ? spin : chain(part.p<0 ? (mine ? size(1) : spin) : placed[part.p],part.m,acts[part.n] ?? (mine ? hero(part.n,s) : motion(part.n,s)))
      if (i || !close) jobs.push({m:placed[i],i:part.i,c:part.c,live:i ? 1 : undefined,b:mine || !i ? undefined : part.b})
    })
    for (const [frame,b] of [['horario',0],['recibo',1],['tablero',5]] as const) {
      const place=mul(spin,marcos[frame])
      for (const prop of props[frame] ?? []) { const part=parts[find(prop.part)]; jobs.push({m:mul(place,prop.m),i:part.i,c:part.c,b,live:1,tint:prop.tint,loose:1}) }
    }

    gl!.bindVertexArray(mesh)
    gl!.enable(gl!.DEPTH_TEST)
    gl!.disable(gl!.BLEND)
    const day=s.day?.light ?? 0, shade=s.shade ?? 0, reachOf=day ? 1.02 : .74, deep=1.6
    const lit=day ? s.day!.sun : moon
    const rl2=Math.hypot(lit[0],lit[1]), sx=[-lit[1]/rl2,lit[0]/rl2,0], sy=[lit[1]*sx[2]-lit[2]*sx[1],lit[2]*sx[0]-lit[0]*sx[2],lit[0]*sx[1]-lit[1]*sx[0]], low=day ? 1.08 : 1.14
    const light=new Float32Array([sx[0]/reachOf,sy[0]/reachOf,-lit[0]/deep,0, sx[1]/reachOf,sy[1]/reachOf,-lit[1]/deep,0, 0,sy[2]/reachOf,-lit[2]/deep,0,
      -sx[1]*low/reachOf,-sy[1]*low/reachOf,lit[1]*low/deep,1])
    if (shade>0) {
      gl!.bindFramebuffer(gl!.FRAMEBUFFER,veil)
      gl!.viewport(0,0,side2,side2)
      gl!.clear(gl!.DEPTH_BUFFER_BIT)
      gl!.enable(gl!.POLYGON_OFFSET_FILL)
      gl!.polygonOffset(1.6,3)
      gl!.useProgram(dark.p)
      gl!.uniformMatrix4fv(dark.u.uLight,false,light)
      gl!.uniform1f(dark.u.uScale,world.q)
      for (const job of jobs) if (job.live || day) { gl!.uniformMatrix4fv(dark.u.uModel,false,job.m); gl!.drawElements(gl!.TRIANGLES,job.c,gl!.UNSIGNED_INT,job.i*4) }
      gl!.disable(gl!.POLYGON_OFFSET_FILL)
    }

    gl!.bindFramebuffer(gl!.FRAMEBUFFER,targets.ms)
    gl!.viewport(0,0,width,height)
    gl!.clearColor(0,0,0,0)
    gl!.clear(gl!.COLOR_BUFFER_BIT|gl!.DEPTH_BUFFER_BIT)
    gl!.useProgram(scene.p)
    gl!.uniformMatrix4fv(scene.u.uView,false,view)
    gl!.uniform1f(scene.u.uScale,world.q)
    gl!.uniform1fv(scene.u.uLamps,s.lamps)
    gl!.uniform2f(scene.u.uRange,world.m0,world.m1)
    gl!.uniform3fv(scene.u.uEye,eye)
    gl!.uniform3fv(scene.u.uFoot,apply(chain(rotZ(-s.stand),rotX(.33)),0,1.012,0))
    gl!.uniform1f(scene.u.uShade,shade)
    gl!.uniform1f(scene.u.uDay,day)
    gl!.uniform1f(scene.u.uSoft,(day ? 1.5 : 2.6)/side2)
    gl!.uniform3fv(scene.u.uMoon,moon)
    if (day) { gl!.uniform3fv(scene.u.uSun,s.day!.sun); gl!.uniform3fv(scene.u.uSunInk,s.day!.ink); gl!.uniform3fv(scene.u.uSkyInk,s.day!.sky) }
    gl!.uniformMatrix4fv(scene.u.uLight,false,chain(move(.5,.5,.5),size(.5),light))
    gl!.activeTexture(gl!.TEXTURE2)
    gl!.bindTexture(gl!.TEXTURE_2D,shadow)
    gl!.uniform1i(scene.u.uShadow,2)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D,felt)
    gl!.uniform1i(scene.u.uFelt,0)
    let turned:number|undefined|null=null, lamp=-1, live=-1
    for (const job of jobs) {
      // La luz de cada barrio gira con él; el muñeco siempre está arriba.
      if (turned!==job.b) {
        const tilt=job.b===undefined ? size(1) : rotZ((s.turn-job.b)*Math.PI/3)
        const beam=(x:number,y:number,z:number)=>{ const l=Math.hypot(x,y,z); return apply(tilt,x/l,y/l,z/l) }
        gl!.uniform3fv(scene.u.uKey,beam(-.5,.8,.66))
        gl!.uniform3fv(scene.u.uRim,beam(.82,.34,-.55))
        gl!.uniform3fv(scene.u.uUp,beam(0,1,0))
        turned=job.b
      }
      if (job.loose && lamp!==job.b) { lamp=job.b!; gl!.uniform1fv(scene.u.uLamps,Array(7).fill(s.lamps[lamp])) }
      if (live!==(job.live ?? 0)) { live=job.live ?? 0; gl!.uniform1f(scene.u.uLive,live) }
      gl!.uniform3fv(scene.u.uTint,job.tint ?? white)
      gl!.uniformMatrix4fv(scene.u.uModel,false,job.m)
      gl!.drawElements(gl!.TRIANGLES,job.c,gl!.UNSIGNED_INT,job.i*4)
    }
    gl!.enable(gl!.BLEND)
    gl!.blendFuncSeparate(gl!.ONE,gl!.ONE,gl!.ZERO,gl!.ONE)
    gl!.depthMask(false)
    gl!.useProgram(glow.p)
    gl!.uniformMatrix4fv(glow.u.uView,false,view)
    gl!.uniformMatrix4fv(glow.u.uModel,false,spin)
    gl!.uniform3fv(glow.u.uRight,right); gl!.uniform3fv(glow.u.uTop,top); gl!.uniform3fv(glow.u.uEye,eye)
    gl!.uniform1fv(glow.u.uLamps,day ? s.lamps.map(v=>v*(1-day)) : s.lamps)
    gl!.bindVertexArray(halos)
    gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP,0,4,world.halos.length)
    gl!.depthMask(true)
    gl!.disable(gl!.DEPTH_TEST)
    gl!.disable(gl!.BLEND)

    gl!.bindFramebuffer(gl!.READ_FRAMEBUFFER,targets.ms)
    gl!.bindFramebuffer(gl!.DRAW_FRAMEBUFFER,targets.out)
    gl!.blitFramebuffer(0,0,width,height,0,0,width,height,gl!.COLOR_BUFFER_BIT,gl!.NEAREST)
    gl!.invalidateFramebuffer(gl!.READ_FRAMEBUFFER,[gl!.COLOR_ATTACHMENT0,gl!.DEPTH_ATTACHMENT])
    gl!.bindTexture(gl!.TEXTURE_2D,targets.color)
    gl!.generateMipmap(gl!.TEXTURE_2D)

    gl!.bindFramebuffer(gl!.FRAMEBUFFER,null)
    gl!.useProgram(flat.p)
    gl!.uniform1i(flat.u.uScene,0)
    gl!.activeTexture(gl!.TEXTURE1)
    gl!.bindTexture(gl!.TEXTURE_2D,glyphs)
    gl!.uniform1i(flat.u.uGlyphs,1)
    gl!.uniform2f(flat.u.uSize,width,height)
    gl!.uniform2f(flat.u.uCell,mark[0],mark[1])
    gl!.uniform1f(flat.u.uGlyphCount,ramp.length)
    gl!.uniform1f(flat.u.uTime,s.time)
    gl!.uniform1f(flat.u.uSolid,s.solid)
    gl!.uniform1f(flat.u.uSpan,2*REACH*shot.unit*ratio)
    gl!.uniform1f(flat.u.uFade,s.fade)
    gl!.uniform3fv(flat.u.uAir,s.air ?? [0,0,0])
    gl!.uniform3f(flat.u.uLens,s.lens[0]*ratio,height-s.lens[1]*ratio,s.lens[2]*ratio)
    gl!.uniform3fv(flat.u.uEdge,s.edge)
    gl!.uniform1f(flat.u.uFloor,s.floor)
    gl!.uniform1f(flat.u.uRoof,s.roof ?? -.02)
    gl!.uniform2f(flat.u.uFocus,shot.x*ratio,height-(shot.y-(1.22-shot.aim)*shot.unit)*ratio)
    gl!.uniform3fv(flat.u.uInk,[.33,.27,.67, .60,.52,1, .79,.67,.98, 1,.70,.55, 1,.95,.88])
    gl!.bindVertexArray(empty)
    gl!.drawArrays(gl!.TRIANGLES,0,3)
    gl!.activeTexture(gl!.TEXTURE0)
  }

  // Dónde cae en el lienzo, en píxeles de la página, un punto de un marco del último cuadro.
  function spot(frame:string,x:number,y:number,z:number):[number,number] {
    const {view,spin}=seen!, p=apply(chain(spin,marcos[frame]),x,y,z), w=view[3]*p[0]+view[7]*p[1]+view[11]*p[2]+view[15]
    const [a,b]=apply(view,p[0],p[1],p[2])
    return [(a/w*.5+.5)*width/ratio,(.5-b/w*.5)*height/ratio]
  }
  return {resize,render,spot,carry,dawn}
}
