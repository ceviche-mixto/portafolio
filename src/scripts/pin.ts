type P = [number,number]
// Transformación que pega un cuadrado de n píxeles a cuatro puntos de la pantalla, en el orden de las agujas del reloj.
export function pin(n:number,[a,b,c,d]:[P,P,P,P]) {
  const x1=b[0]-c[0], x2=d[0]-c[0], x3=a[0]-b[0]+c[0]-d[0], y1=b[1]-c[1], y2=d[1]-c[1], y3=a[1]-b[1]+c[1]-d[1]
  const det=x1*y2-x2*y1, g=(x3*y2-x2*y3)/det, h=(x1*y3-x3*y1)/det
  const m=[b[0]-a[0]+g*b[0],b[1]-a[1]+g*b[1],0,g, d[0]-a[0]+h*d[0],d[1]-a[1]+h*d[1],0,h, 0,0,n,0, a[0]*n,a[1]*n,0,n]
  return `matrix3d(${m.map(v=>v/n).join()})`
}
