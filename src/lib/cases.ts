import type { Language } from './site'

interface Study {
  heading: string
  body: string
  decision: string
  reason: string
  demo: string
  labels: string[]
  captions?: string[]
}

export function studies(lang: Language): Record<string,Study> {
  return lang === 'es' ? {
    gradeo: {
      heading:'Desde la matrícula hasta el último examen',
      body:'Creé GRADEO y soy su único desarrollador. Es una plataforma integral de gestión académica universitaria. Antes de la matrícula, el estudiante compara docentes en el ranking, lee reseñas anónimas y prueba combinaciones de secciones en un constructor interactivo que detecta cruces de horario.',
      decision:'Convertir el sílabo en un plan de estudio',
      reason:'La lectura inteligente de sílabos ayuda a organizar cursos y evaluaciones. Con las notas ingresadas, el estudiante puede calcular su promedio y proyectar cuánto necesita en el siguiente examen. Para preparar ese examen tiene un editor de apuntes y un temporizador Pomodoro dentro de la misma plataforma.',
      demo:'Buscar un docente con un apellido incompleto',
      labels:['Inicio','Horario','Notas'],
    },
    onectrl: {
      heading:'Una venta cambia según el negocio',
      body:'OneCtrl es un ecosistema SaaS empresarial que reúne punto de venta (POS), gestión comercial, inventario y operaciones. Una tienda necesita cobrar y controlar existencias. Un restaurante coordina pedidos y mesas. Gimnasios, clínicas y negocios de servicios gestionan la atención a lo largo de varias visitas.',
      decision:'Adaptar cada módulo al trabajo del sector',
      reason:'Como desarrollador e investigador de software del equipo, trabajo en el desarrollo y la evolución de módulos operativos completos. En gimnasios, mi trabajo abarca la gestión de socios, planes y acceso. En restaurantes optimizo la experiencia móvil y los flujos de atención para que el personal pueda trabajar desde la mesa.',
      demo:'Comparar operaciones por sector',
      labels:['Tienda','Gimnasio','Restaurante'],
      captions:['El personal registra la venta, cobra y comprueba las existencias.','El equipo asigna planes, valida accesos y lleva el control de las renovaciones.','El personal toma el pedido, coordina con cocina y cobra la cuenta.'],
    },
    studio: {
      heading:'Una línea de tiempo escrita en código',
      body:'Desarrollé un motor nativo para producir video y motion graphics de forma programática. Node.js controla Chromium sin GPU. Para cada instante, el motor dibuja en Canvas un cuadro RGBA de 1080 × 1920 y lo envía a FFmpeg. Python mezcla el audio y comprueba el archivo decodificado.',
      decision:'Mantener un solo cuadro en tránsito',
      reason:'Cuando el codificador no puede recibir más datos, el motor espera antes de dibujar el siguiente cuadro. Así evita acumular en memoria los 450 cuadros del render. En la ejecución de A21, la auditoría registró 650,2 MB de RAM en el pico y 450 cuadros únicos a 30 fps. El máster de 15 segundos usa H.264 y AAC a 48 kHz.',
      demo:'Mesa de montaje',
      labels:['2 s','7 s','14 s'],
    },
    a21: {
      heading:'Seis obras para entrar al estudio',
      body:'Desarrollé la web de Estudio A21 Arquitectura para presentar su trabajo en arquitectura, interiores y paisajismo. La portada da todo el espacio a una obra por vez. El visitante puede pasar del Centro Odontológico CB a un edificio multifamiliar de siete niveles sin abandonar el encuadre.',
      decision:'Separar la visita del catálogo',
      reason:'En portada, la rueda y las flechas cambian la obra seleccionada. El índice permite saltar la secuencia y comparar viviendas, comercios y consultorios. Cada proyecto abre su propia ficha con imágenes y datos de la obra. Desde allí el visitante puede volver al catálogo o contactar al estudio.',
      demo:'Cambiar de obra en la portada',
      labels:['Centro Odontológico CB','Edificio de 7 niveles'],
    },
    londres: {
      heading:'Del audio de escritorio a una respuesta visible',
      body:'Construí LONDRES para seguir una conversación desde el escritorio o el teléfono. La captura WASAPI toma la salida de audio de Windows. La señal se convierte a mono a 16 kHz y Silero VAD detecta los tramos de voz para formar segmentos WAV en memoria.',
      decision:'Actualizar dos pantallas sin bloquear la interfaz',
      reason:'Los hilos de audio y red envían eventos por señales de PyQt6. El HUD agrupa los fragmentos de la respuesta antes de redibujarse. El espejo móvil recibe el estado por WebSocket. Al congelar la vista se puede leer una respuesta mientras siguen llegando nuevos fragmentos.',
      demo:'Una sesión de LONDRES',
      labels:['En vivo','Guion','Vista congelada','Repaso','Perfil'],
    },
    cevichess: {
      heading:'Leer las 64 casillas',
      body:'Desarrollé ceviCHESS con un motor UCI en C++17 y una capa de visión en Python. En capturas 2D, OpenCV ajusta una cuadrícula de 8 × 8 y compara las casillas con plantillas aprendidas en la posición inicial. Para la cámara, una homografía corrige la perspectiva del tablero.',
      decision:'Del motor UCI al robot',
      reason:'El seguimiento compara los cambios de ocupación con las jugadas legales de python-chess. Si una lectura no es válida conserva la última posición. Otro hilo envía la posición al motor por UCI. La búsqueda negamax usa poda alfa-beta y profundización iterativa. La evaluación usa tablas PeSTO o una red neuronal si hay pesos disponibles. La recomendación puede aparecer sobre la pantalla del PC, en realidad aumentada en el iPhone o viajar por puerto serie a un ESP32 o Arduino.',
      demo:'Del análisis a la jugada',
      labels:['Overlay de escritorio','Cliente móvil'],
    },
  } : {
    gradeo: {
      heading:'From enrolment to the final exam',
      body:'I created GRADEO and am its sole developer. It brings the entire university semester into one academic management platform. Before enrolling, students can compare instructor rankings, read anonymous reviews and test different course sections in an interactive timetable that flags conflicts.',
      decision:'Turn the syllabus into a study plan',
      reason:'An intelligent syllabus reader helps organise courses and assessments. Students enter their grades to calculate their average and forecast what they need on the next exam. They can prepare for it with the built-in notes editor and Pomodoro timer.',
      demo:'Look up an instructor with a partial surname',
      labels:['Home','Timetable','Grades'],
    },
    onectrl: {
      heading:'What counts as a sale depends on the business',
      body:'OneCtrl is an enterprise SaaS platform for point of sale (POS), commercial management, inventory and operations. Shops take payments and monitor stock. Restaurants coordinate orders and tables. Gyms, clinics and service businesses manage customer care across multiple visits.',
      decision:'Adapt each module to the sector',
      reason:'As a software developer and researcher on the team, I develop and improve complete operational modules. My work for gyms covers members, plans and access. For restaurants I optimise mobile interactions and service workflows so staff can work directly at the table.',
      demo:'Compare workflows by sector',
      labels:['Retail','Gym','Restaurant'],
      captions:['Staff record a sale, take payment and check stock.','The team assigns plans, checks access and tracks renewals.','Staff take an order, coordinate with the kitchen and settle the bill.'],
    },
    studio: {
      heading:'A timeline written in code',
      body:'I built a native engine to generate video and motion graphics programmatically. Node.js drives Chromium without a GPU. For each point in time the engine draws a 1080 × 1920 RGBA frame on Canvas and sends it to FFmpeg. Python mixes the audio and checks the decoded output.',
      decision:'Keep one frame in flight',
      reason:'When the encoder cannot accept more data, the renderer waits before drawing the next frame. That keeps it from buffering all 450 frames in memory. The A21 run peaked at 650.2 MB of RAM and produced 450 unique frames at 30 fps. The 15-second master uses H.264 and 48 kHz AAC audio.',
      demo:'Editing desk',
      labels:['2 s','7 s','14 s'],
    },
    a21: {
      heading:'Six projects introduce the practice',
      body:'I built the website for Estudio A21 Arquitectura to showcase its architecture, interiors and landscaping. The homepage gives each project the entire screen. Visitors move from the CB Dental Centre to a seven-storey apartment building without leaving the frame.',
      decision:'Separate the guided tour from the catalogue',
      reason:'The wheel and arrow controls change the featured project on the homepage. The index lets visitors skip the sequence and compare homes, shops and clinics. Each project opens a dedicated page with images and specifications. Visitors can return to the catalogue or contact the studio.',
      demo:'Switch between featured projects',
      labels:['CB Dental Centre','Seven-storey building'],
    },
    londres: {
      heading:'From desktop audio to a visible answer',
      body:'I built LONDRES to follow a conversation on a desktop or phone. WASAPI captures the Windows audio output. A resampler converts the signal to 16 kHz mono and Silero VAD identifies speech to form WAV segments in memory.',
      decision:'Update two screens while keeping the interface responsive',
      reason:'Audio and network threads send events through PyQt6 signals. The HUD batches fragments of the answer before repainting. A mobile mirror receives the state over WebSocket. Freezing the display lets the reader finish an answer while new fragments keep arriving.',
      demo:'A LONDRES session',
      labels:['Live','Script','Frozen view','Review','Profile'],
    },
    cevichess: {
      heading:'Reading all 64 squares',
      body:'I developed ceviCHESS with a C++17 UCI engine and a Python vision layer. For 2D screenshots, OpenCV fits an 8 × 8 grid and compares squares with templates learned from the starting position. A homography corrects the perspective of camera images.',
      decision:'From the UCI engine to the robot',
      reason:'The tracker compares occupancy changes with legal moves from python-chess. It keeps the previous position when a reading fails validation. A separate thread sends the position to the engine over UCI. Negamax search uses alpha-beta pruning and iterative deepening. Evaluation uses PeSTO tables or a neural network when weights are available. The move can appear on a desktop overlay or in AR on an iPhone, or travel over a serial connection to an ESP32 or Arduino.',
      demo:'From analysis to a move',
      labels:['Desktop overlay','Mobile client'],
    },
  }
}
