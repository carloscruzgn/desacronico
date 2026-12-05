// Los mazos que se pueden elegir para una partida: las cinco series del juego impreso y los de la edición digital.
// Lo usan la web y el servidor. Las cartas de la edición digital salen de scripts/mazos-digitales.mjs.
import { ERAS, type Ambito, type Carta, type Era, type Serie } from './tipos'

export interface Mazo {
  id: string
  titulo: string
  /** Una línea: de qué va el mazo. */
  descripcion: string
  /** Color de sus cartas. */
  serie: Serie
  /** Sección en la que sale en «Elegir mazos»; solo los digitales. */
  seccion?: Seccion
  /** Aún sin cartas: sale como «Próximamente». */
  pronto?: boolean
}

export const SECCIONES = ['Comunicación', 'Social', 'Científico', 'Arte', 'Local'] as const
export type Seccion = (typeof SECCIONES)[number]

/** Las cinco series del juego impreso: su id es el de su ámbito. */
export const ORIGINALES: Mazo[] = [
  { id: 'comunicacion', titulo: 'Comunicación', descripcion: 'Escritura, lengua y literatura', serie: 'comunicacion' },
  { id: 'social', titulo: 'Social', descripcion: 'Historia, política y sociedad', serie: 'social' },
  { id: 'cientifico', titulo: 'Científico', descripcion: 'Ciencia, técnica e inventos', serie: 'cientifico' },
  { id: 'mujer', titulo: 'Mujer y género', descripcion: 'Derechos de las mujeres e igualdad', serie: 'mujer' },
  { id: 'coria', titulo: 'Coria', descripcion: 'La historia de la ciudad', serie: 'coria' },
]

export const DIGITALES: Mazo[] = [
  { id: 'literatura-universal', titulo: 'Literatura universal', descripcion: 'Obras y autores de todo el mundo', serie: 'comunicacion', seccion: 'Comunicación' },
  { id: 'literatura-castellana', titulo: 'Literatura en castellano', descripcion: 'De la Edad Media a hoy', serie: 'comunicacion', seccion: 'Comunicación' },
  { id: 'muertes', titulo: 'Muerte de personajes históricos', descripcion: 'De Tutankamón a Mandela', serie: 'social', seccion: 'Social' },
  { id: 'guerras', titulo: 'Guerras', descripcion: 'Comienzos, finales y hechos clave', serie: 'social', seccion: 'Social' },
  { id: 'exploraciones', titulo: 'Exploraciones y viajes', descripcion: 'Expediciones por tierra, mar y aire', serie: 'social', seccion: 'Social' },
  { id: 'deporte', titulo: 'Juegos Olímpicos y deporte', descripcion: 'De Olimpia a hoy', serie: 'social', seccion: 'Social' },
  { id: 'fisica-astronomia', titulo: 'Física y astronomía', descripcion: 'Del cosmos al átomo', serie: 'cientifico', seccion: 'Científico' },
  { id: 'extincion', titulo: 'Extinción de animales', descripcion: 'El último ejemplar conocido', serie: 'cientifico', seccion: 'Científico' },
  { id: 'medicina', titulo: 'Medicina', descripcion: 'Avances y descubrimientos', serie: 'cientifico', seccion: 'Científico' },
  { id: 'alimentos', titulo: 'Alimentos que cambiaron Europa', descripcion: 'Del Nuevo Mundo y de Oriente', serie: 'cientifico', seccion: 'Científico', pronto: true },
  { id: 'pintura-1', titulo: 'Pintura hasta 1500', descripcion: 'De las cuevas al gótico', serie: 'arte', seccion: 'Arte' },
  { id: 'pintura-2', titulo: 'Pintura de 1500 a 1800', descripcion: 'Renacimiento, barroco y rococó', serie: 'arte', seccion: 'Arte' },
  { id: 'pintura-3', titulo: 'Pintura del siglo XIX', descripcion: 'Del romanticismo al posimpresionismo', serie: 'arte', seccion: 'Arte' },
  { id: 'pintura-4', titulo: 'Pintura desde 1900', descripcion: 'Vanguardias y arte actual', serie: 'arte', seccion: 'Arte' },
  { id: 'escultura', titulo: 'Escultura', descripcion: 'De la prehistoria a hoy', serie: 'arte', seccion: 'Arte' },
  { id: 'arquitectura', titulo: 'Arquitectura', descripcion: 'Edificios que marcaron época', serie: 'arte', seccion: 'Arte' },
  { id: 'comics', titulo: 'Cómics', descripcion: 'Historietas de los siglos XX y XXI', serie: 'arte', seccion: 'Arte' },
  { id: 'musica', titulo: 'Música', descripcion: 'Compositores, obras e instrumentos', serie: 'arte', seccion: 'Arte' },
  { id: 'cine', titulo: 'Cine', descripcion: 'Películas que hicieron historia', serie: 'arte', seccion: 'Arte', pronto: true },
  { id: 'extremadura', titulo: 'Extremadura', descripcion: 'La historia de la región', serie: 'coria', seccion: 'Local' },
]

export const MAZOS: Mazo[] = [...ORIGINALES, ...DIGITALES]
export const porMazo: Record<string, Mazo> = Object.fromEntries(MAZOS.map((m) => [m.id, m]))
/** Lo que se elige de entrada. */
export const MAZOS_DEFECTO = ['comunicacion', 'social', 'cientifico']

/** El mazo de una carta: las originales no lo llevan y es el de su ámbito. */
export const mazoDe = (c: Carta): string => c.mazo ?? c.ambito

/** Las cartas que entran en una partida con esos mazos y esas edades. */
export function cartasElegidas<C extends Carta>(cartas: C[], mazos: string[], edades: Era[]): C[] {
  return cartas.filter((c) => mazos.includes(mazoDe(c)) && edades.includes(c.era))
}

export interface Seleccion {
  mazos: string[]
  edades: Era[]
}
/** Mazos y edades válidos, en su orden, a partir de lo que venga (ajustes guardados, un mensaje). Admite el formato
    de antes, con `ambitos`: entonces las cinco series de entrada pasan a ser los mazos de ahora por defecto. */
export function seleccionValida(c: { mazos?: unknown; edades?: unknown; ambitos?: unknown } | null | undefined): Seleccion {
  const lista = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : null)
  let mazos = lista(c?.mazos)
  const viejos = lista(c?.ambitos)
  if (!mazos && viejos) mazos = viejos.length === ORIGINALES.length ? MAZOS_DEFECTO : viejos
  const edades = lista(c?.edades)
  return {
    mazos: MAZOS.filter((m) => !m.pronto && (mazos ?? MAZOS_DEFECTO).includes(m.id)).map((m) => m.id),
    edades: ERAS.filter((e) => (edades ?? ERAS).includes(e)),
  }
}

/** Las series originales entre unos mazos: para los dispositivos con la versión anterior, que solo saben de series. */
export const ambitosDe = (mazos: string[]): Ambito[] => ORIGINALES.filter((m) => mazos.includes(m.id)).map((m) => m.id as Ambito)
