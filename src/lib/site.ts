export type Language = 'es' | 'en'

export const profile = {
  name: 'Giancarlo Larios',
  role: { es: 'Desarrollador de software · DevOps', en: 'Software developer · DevOps' },
  location: { es: 'Chiclayo, Perú', en: 'Chiclayo, Peru' },
  work: { es: 'Remoto / Híbrido', en: 'Remote / Hybrid' },
  email: 'giancarlolarios123@gmail.com',
  viewer: { es:'/cv', en:'/en/cv' },
  github: 'https://github.com/ceviche-mixto',
  linkedin: 'https://www.linkedin.com/in/giancarlo-larios-infantes/',
  cv: { es: '/cv/giancarlo-larios-cv-es.pdf', en: '/cv/giancarlo-larios-cv-en.pdf' },
} as const
