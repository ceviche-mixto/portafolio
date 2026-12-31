import type { Language } from './site'

export function projects(lang: Language) {
  const es = lang === 'es'
  const own = es ? 'Sistema propio' : 'Personal project'
  return [
    { id:'gradeo', name:'GRADEO', type:es ? 'Producto propio en producción' : 'My product in production',
      url:'https://gradeo.vercel.app/',
      summary:es ? 'Un ciclo universitario bajo control. Proyecta tus notas, arma horarios sin cruces y elige docentes con reseñas anónimas.'
        : 'Manage a whole semester. Forecast grades, build a conflict-free timetable and compare anonymous instructor reviews.',
      images:['gradeo-ciclo.webp','gradeo-horario.webp','gradeo-notas.webp'] },
    { id:'onectrl', name:'OneCtrl', type:es ? 'Desarrollador e investigador de software' : 'Software developer and researcher',
      url:'https://www.onectrl.es/',
      summary:es ? 'SaaS de punto de venta, inventario y gestión comercial. En el equipo desarrollo módulos para gimnasios y mejoro la atención móvil en restaurantes.'
        : 'Point of sale, inventory and business management SaaS. On the team, I build gym management tools and improve mobile restaurant service.',
      images:['one-pos.webp','one-gym.webp','one-food.webp'] },
    { id:'studio', name:'Super Motion Studio', type:own,
      summary:es ? 'Motor nativo de video y motion graphics por código. Explora Farmacia y descubre cómo usé el motor en parte de la producción de La cuarta luz.'
        : 'A native engine for programmatic video and motion graphics. Explore Farmacia and see how the engine helped produce part of La cuarta luz.',
      images:['farmacia.webp','farmacia-7.webp','farmacia-14.webp'], video:'farmacia-360.mp4' },
    { id:'a21', name:'Estudio A21 Arquitectura', type:es ? 'Desarrollo web para el estudio' : 'Website for the studio',
      url:'https://a21-arquitectura.vercel.app/',
      summary:es ? 'Un recorrido a pantalla completa por las obras del estudio. Cada vivienda, comercio y consultorio tiene su propia ficha y galería.'
        : 'A full-screen tour of the studio’s work. Each home, shop and clinic has its own project brief and gallery.',
      images:['a21.webp','a21-edificio.webp'] },
    { id:'londres', name:'LONDRES', type:own,
      summary:es ? 'Asistente de audio en tiempo real. Un HUD de escritorio en PyQt6 y un espejo móvil por WebSocket muestran la misma respuesta.'
        : 'A real-time audio assistant. A PyQt6 desktop HUD and a mobile mirror over WebSocket display the same answer.',
      images:['londres-en-vivo.webp','londres-guion.webp','londres-congelado.webp','londres-repaso.webp','londres-propio.webp'] },
    { id:'cevichess', name:'ceviCHESS', type:own,
      summary:es ? 'De la cámara al tablero físico. ceviCHESS reconoce las piezas, analiza la posición y puede enviar la jugada a un robot.'
        : 'From camera to physical board. ceviCHESS recognises pieces, analyses the position and can send a move to a robot.',
      images:['overlay17.webp','cevi.webp'], video:'cevichess.mp4' },
  ]
}

export const projectPath = (lang: Language, id: string) =>
  (lang === 'es' ? '/proyectos/' : '/en/projects/') + id

// Proporción de las capturas que no son 16:10; reserva su sitio exacto antes de cargarlas.
const ratios: Record<string, number> = {
  'one-pos.webp':1220/687, 'one-gym.webp':1220/687, 'one-food.webp':1220/687,
  'farmacia.webp':9/16, 'farmacia-7.webp':9/16, 'farmacia-14.webp':9/16,
  'londres-en-vivo.webp':910/682, 'londres-repaso.webp':910/682, 'londres-propio.webp':910/682,
  'londres-guion.webp':560/196, 'londres-congelado.webp':560/156,
  'overlay17.webp':1, 'cevi.webp':530/850,
}
export const ratio = (src: string) => ratios[src] ?? 1.6
