// Encuadre de cada barrio en su ficha. El tamaño y el sitio en pantalla los pone barrio.css.
// stand es dónde espera el muñeco, para no tapar lo que se toca; air, el color del aire de alrededor.
export const shots = {
  gradeo:{aim:1.26,away:3.3,lift:.16,around:0,stand:-.23,air:0x6a4dff},
  onectrl:{aim:1.2,away:3.2,lift:.17,around:0,stand:.12,air:0x2f8dff},
  studio:{aim:1.22,away:3.2,lift:.16,around:0,stand:.12,air:0xff5a3c},
  a21:{aim:1.18,away:3.2,lift:.2,around:0,stand:.32,air:0xd98a4a},
  londres:{aim:1.34,away:3.5,lift:.14,around:0,stand:-.24,air:0x1fb89a},
  cevichess:{aim:1.1,away:2.7,lift:.74,around:0,stand:.3,air:0xb04dff},
}
export type Place = keyof typeof shots
export const order = Object.keys(shots) as Place[]

// Encuadre de una ficha según la ventana. Se mide con una sonda, así que sirve también desde la portada
// o desde otra ficha: el viaje termina justo donde la página siguiente empieza.
export function framing(id:Place) {
  const probe=document.createElement('div')
  probe.className='probe'; probe.dataset.barrio=id
  probe.innerHTML='<i class="frame"></i><b></b>'
  document.body.append(probe)
  const [frame,column]=[...probe.children].map(el=>getComputedStyle(el)), px=(v:string)=>parseFloat(v)
  const unit=px(frame.width)/2.6, x=px(frame.left)+1.3*unit, y=px(frame.top)+.96*unit
  const width=probe.clientWidth, tall=probe.clientHeight, right=px(column.left)+px(column.width), beside=right<x
  const roof=(document.querySelector('header')!.offsetHeight+44)*(beside ? .7 : 1)
  probe.remove()
  return {unit,x,y,tall,width,floor:beside ? 0 : .06,roof:roof/tall,edge:[-1,.5-(right+18)/width,Number(beside)] as [number,number,number]}
}
