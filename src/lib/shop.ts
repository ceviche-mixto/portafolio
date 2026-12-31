import type {Language} from './site'

// Productos y precios de ejemplo para la demo de OneCtrl.
export interface Item { name:Record<Language,string>, price:number, stock?:number, months?:number }
export const sectors:{name:Record<Language,string>, items:Item[]}[] = [
  {name:{es:'Tienda',en:'Retail'},items:[
    {name:{es:'Arroz 5 kg',en:'Rice 5 kg'},price:24.9,stock:12},
    {name:{es:'Aceite 1 L',en:'Oil 1 L'},price:11.5,stock:8},
    {name:{es:'Leche',en:'Milk'},price:4.8,stock:20},
  ]},
  {name:{es:'Gimnasio',en:'Gym'},items:[
    {name:{es:'Plan mensual',en:'Monthly plan'},price:120,months:1},
    {name:{es:'Trimestral',en:'Quarterly'},price:320,months:3},
    {name:{es:'Pase del día',en:'Day pass'},price:15},
  ]},
  {name:{es:'Restaurante',en:'Restaurant'},items:[
    {name:{es:'Hamburguesa',en:'Burger'},price:22},
    {name:{es:'Ceviche',en:'Ceviche'},price:35},
    {name:{es:'Limonada',en:'Lemonade'},price:8},
  ]},
]
export const money=(value:number,lang:Language)=>new Intl.NumberFormat(lang==='es' ? 'es-PE' : 'en-GB',{style:'currency',currency:'PEN'}).format(value)
export const tag=({price}:Item,lang:Language,stock?:number)=>money(price,lang)+(stock===undefined ? '' : lang==='es' ? `, quedan ${stock}` : `, ${stock} left`)
