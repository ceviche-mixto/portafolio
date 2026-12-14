import type { Language } from './site'

export function projects(lang: Language) {
  const es = lang === 'es'
  const own = es ? 'Sistema propio' : 'Personal project'
  return [
    { id:'gradeo', name:'GRADEO', type:es ? 'Producto propio en producción' : 'My product in production',
      url:'https://gradeo.vercel.app/',
      summary:es ? 'Un ciclo universitario bajo control. Proyecta tus notas, arma horarios sin cruces y elige docentes con reseñas anónimas.'
        : 'Manage a whole semester. Forecast grades, build a conflict-free timetable and compare anonymous instructor reviews.',
      images:['gradeo-busqueda.png','gradeo-ranking.webp','gradeo-resultado.png'] },
    { id:'onectrl', name:'OneCtrl', type:es ? 'Desarrollador e investigador de software' : 'Software developer and researcher',
      url:'https://www.onectrl.es/',
      summary:es ? 'SaaS de punto de venta, inventario y gestión comercial. En el equipo desarrollo módulos para gimnasios y mejoro la atención móvil en restaurantes.'
        : 'Point of sale, inventory and business management SaaS. On the team, I build gym management tools and improve mobile restaurant service.',
      images:['one-pos.webp','one-gym.webp','one-food.webp'] },
    { id:'studio', name:'Super Motion Studio', type:own,
      summary:es ? 'Motor nativo de video y motion graphics por código. El render de A21 produjo 450 cuadros únicos en 15 segundos sin GPU.'
        : 'A native engine for programmatic video and motion graphics. The A21 render produced 450 unique frames in 15 seconds without a GPU.',
      images:['astra-03.webp','astra-07.webp','astra-00.webp'], video:'studio-360.mp4' },
    { id:'a21', name:'Estudio A21 Arquitectura', type:es ? 'Desarrollo web para el estudio' : 'Website for the studio',
      url:'https://a21-arquitectura.vercel.app/',
      summary:es ? 'Un recorrido a pantalla completa por las obras del estudio. Cada vivienda, comercio y consultorio tiene su propia ficha y galería.'
        : 'A full-screen tour of the studio’s work. Each home, shop and clinic has its own project brief and gallery.',
      images:['a21.webp','a21-edificio.webp'] },
    { id:'londres', name:'LONDRES', type:own,
      summary:es ? 'Asistente de audio en tiempo real. Un HUD de escritorio en PyQt6 y un espejo móvil por WebSocket muestran la misma respuesta.'
        : 'A real-time audio assistant. A PyQt6 desktop HUD and a mobile mirror over WebSocket display the same answer.',
      images:['hud.webp','londres.webp'], video:'londres.mp4' },
    { id:'cevichess', name:'ceviCHESS', type:own,
      summary:es ? 'Motor híbrido de ajedrez. Python reconoce el tablero en una captura y C++17 calcula la mejor jugada.'
        : 'A hybrid chess engine. Python recognises the board from a screenshot and C++17 calculates the best move.',
      images:['overlay17.webp','cevi.webp'], video:'cevichess.mp4' },
  ]
}

export const projectPath = (lang: Language, id: string) =>
  (lang === 'es' ? '/proyectos/' : '/en/projects/') + id
