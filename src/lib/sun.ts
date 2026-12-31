// Posición del sol en Chiclayo (6,77° S, 79,84° O, UTC-5) según el día y la hora del reloj.
const rad = Math.PI/180
const latitude = -6.77*rad
const noon = 739   // mediodía solar, en minutos; la ecuación del tiempo mueve menos de 3 en los solsticios

export const tilt = {june:23.44, december:-23.44}
export type Season = keyof typeof tilt

export function sun(minutes:number, season:Season) {
  const d = tilt[season]*rad, h = (minutes-noon)/4*rad
  const up = Math.sin(latitude)*Math.sin(d)+Math.cos(latitude)*Math.cos(d)*Math.cos(h)
  return {
    altitude:Math.asin(up)/rad,
    east:-Math.cos(d)*Math.sin(h),
    north:Math.sin(d)*Math.cos(latitude)-Math.cos(d)*Math.sin(latitude)*Math.cos(h),
    up,
  }
}

// Sitio del disco en el arco de la demo, que va de 5:00 a 22:00 y tiene el horizonte al 83 % de su alto.
export const place=(minutes:number,season:Season)=>`${((minutes-300)/10.2).toFixed(2)}cqw ${((76-sun(minutes,season).altitude)/.92).toFixed(2)}cqh`
