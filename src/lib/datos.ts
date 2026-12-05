import cartasJson from '../../compartido/cartas.json'
import { esAvatar } from '../../compartido/avatares'
import { MANO_MAX, MANO_MIN, MAX_JUGADORES, OPCIONES, topeValido, type Anios, type EstadoClasico } from '../../compartido/clasico'
import type { Config } from '../../compartido/protocolo'
import type { Carta } from '../../compartido/tipos'
import { mazoDe, ORIGINALES, seleccionValida, type Seleccion } from '../../compartido/mazos'

export const cartas = cartasJson as Carta[]
export const porId: Record<string, Carta> = Object.fromEntries(cartas.map((c) => [c.id, c]))

/** Cartas de cada mazo (las series originales cuentan como mazos). */
export const cuentaPorMazo = cartas.reduce((n, c) => ((n[mazoDe(c)] = (n[mazoDe(c)] ?? 0) + 1), n), {} as Record<string, number>)

/** Los años van en un archivo aparte que solo se descarga para jugar en este dispositivo. */
let anios: Promise<Anios> | null = null
export function cargarAnios(): Promise<Anios> {
  // Si falla la descarga (un corte de cobertura), no se guarda el fallo: la próxima vez se vuelve a pedir.
  return (anios ??= import('../../compartido/anios.json').then(
    (m) => m.default as unknown as Anios,
    (e) => {
      anios = null
      throw e
    },
  ))
}

/** El año como se escribe en la carta: «c.» si es aproximado y un guion antes de nuestra era («c. -3500»).
    Es el guion corriente, como en la carta impresa: las letras del juego no tienen el signo menos tipográfico. */
export function anioTexto(f: { anio: number; circa: boolean } | null | undefined): string {
  if (!f) return ''
  // Las fechas del universo van en millones de años, como en la carta impresa: «-13797 millones».
  const numero = enMillones(f.anio) ? `${Math.abs(f.anio) / 1e6} millones` : `${Math.abs(f.anio)}`
  return `${f.circa ? 'c. ' : ''}${f.anio < 0 ? '-' : ''}${numero}`
}

/** Fechas de millones de años (el Big Bang, el Sistema Solar): se escriben y se dicen en millones. */
export const enMillones = (anio: number) => Math.abs(anio) >= 1e6 && anio % 1e6 === 0

/** El año dicho con palabras, para el lector de pantalla: «hacia el año 3500 antes de Cristo», «1492»,
    «hace 13.797 millones de años». Sin `conCirca`, solo el número (para decir entre qué años va un hueco). */
export function anioHablado(f: { anio: number; circa: boolean } | null | undefined, conCirca = true): string {
  if (!f) return ''
  if (enMillones(f.anio)) {
    const millones = String(Math.abs(f.anio) / 1e6).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    const cuando = f.anio < 0 ? `hace ${millones} millones de años` : `${millones} millones`
    return conCirca && f.circa ? `hacia ${cuando}` : cuando
  }
  const numero = f.anio < 0 ? `${-f.anio} antes de Cristo` : `${f.anio}`
  return conCirca && f.circa ? `hacia el año ${numero}` : numero
}

const lista = typeof Intl !== 'undefined' && 'ListFormat' in Intl ? new Intl.ListFormat('es', { type: 'conjunction' }) : null
/** «Ana», «Ana y Benito», «Ana, Benito y Carla». */
export function enLista(nombres: string[]): string {
  return lista ? lista.format(nombres) : nombres.join(' y ')
}

export function textoPlano(c: Carta): string {
  return c.texto.replace(/<[^>]+>/g, '')
}

// Partida local guardada, para que recargar la página en el móvil no la pierda.
const CLAVE = 'desacronico.partida'
export function guardarPartida(e: EstadoClasico | null) {
  try {
    if (e) localStorage.setItem(CLAVE, JSON.stringify(e))
    else localStorage.removeItem(CLAVE)
  } catch {
    // sin almacenamiento (modo privado): la partida sigue, pero no se conserva
  }
}
export function partidaGuardada(): EstadoClasico | null {
  try {
    const e = JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
    // Lo guardado puede estar roto o ser de un formato viejo: si algo no cuadra, se descarta.
    const cartasValidas = (l: unknown) => Array.isArray(l) && l.every((id) => typeof id === 'string' && !!porId[id])
    const sitio = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < e.jugadores.length
    const valen =
      e?.modo === 'clasico' &&
      Array.isArray(e.ganadores) &&
      !e.ganadores.length &&
      cartasValidas(e.cronologia) &&
      e.cronologia.length > 0 &&
      cartasValidas(e.mazo) &&
      cartasValidas(e.descartes) &&
      Array.isArray(e.jugadores) &&
      e.jugadores.length >= 1 &&
      e.jugadores.length <= MAX_JUGADORES &&
      e.jugadores.every((j: Record<string, unknown>) => typeof j?.nombre === 'string' && cartasValidas(j.mano)) &&
      sitio(e.turno) &&
      sitio(e.inicial) &&
      Number.isInteger(e.ronda)
    if (!valen) return null
    // Partidas guardadas antes de que hubiera opciones, o con alguna que falta.
    const o = e.opciones ?? {}
    const n = Number(o.cartasIniciales)
    e.opciones = {
      ...o,
      cartasIniciales: Number.isInteger(n) && n >= MANO_MIN && n <= MANO_MAX ? n : OPCIONES.cartasIniciales,
      alFallar: o.alFallar === 'recolocar' ? 'recolocar' : 'descartar',
    }
    return e
  } catch {
    return null
  }
}

// Últimos ajustes elegidos, para proponerlos en la partida siguiente.
const CLAVE_CONFIG = 'desacronico.config'
export function configGuardada(): Config {
  const defecto: Config = { ...seleccionValida(null), opciones: { ...OPCIONES } }
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE_CONFIG) ?? 'null')
    const { mazos, edades } = seleccionValida(c)
    if (!mazos.length || !edades.length || !c.opciones || typeof c.opciones !== 'object') return defecto
    const n = Number(c.opciones.cartasIniciales)
    return {
      mazos,
      edades,
      opciones: {
        cartasIniciales: Number.isInteger(n) && n >= MANO_MIN && n <= MANO_MAX ? n : OPCIONES.cartasIniciales,
        alFallar: c.opciones.alFallar === 'recolocar' ? 'recolocar' : 'descartar',
        topeCronologia: topeValido(c.opciones.topeCronologia),
      },
    }
  } catch {
    return defecto
  }
}
export function guardarConfig(c: Config) {
  try {
    localStorage.setItem(CLAVE_CONFIG, JSON.stringify(c))
  } catch {
    // sin almacenamiento
  }
}

// Los jugadores de la última partida local (nombres tal como se escribieron y avatares), para no
// tener que escribirlos otra vez.
const CLAVE_JUGADORES = 'desacronico.jugadores'
export interface JugadoresGuardados {
  nombres: string[]
  avatares: string[]
}
export function jugadoresGuardados(): JugadoresGuardados | null {
  try {
    const j = JSON.parse(localStorage.getItem(CLAVE_JUGADORES) ?? 'null')
    const valen =
      Array.isArray(j?.nombres) &&
      Array.isArray(j?.avatares) &&
      j.nombres.length >= 1 &&
      j.nombres.length <= MAX_JUGADORES &&
      j.nombres.length === j.avatares.length &&
      j.nombres.every((n: unknown) => typeof n === 'string') &&
      // '' es «sin elegir»: se da uno al azar al repartir.
      j.avatares.every((a: unknown) => a === '' || esAvatar(a)) &&
      new Set(j.avatares.filter(Boolean)).size === j.avatares.filter(Boolean).length
    return valen ? { nombres: j.nombres.map((n: string) => n.slice(0, 14)), avatares: j.avatares } : null
  } catch {
    return null
  }
}
export function guardarJugadores(j: JugadoresGuardados) {
  try {
    localStorage.setItem(CLAVE_JUGADORES, JSON.stringify(j))
  } catch {
    // sin almacenamiento
  }
}

/** Mazos y edades con los que se hizo el mazo de una partida. Las guardadas antes de tener mazos llevan sus series,
    y las de antes aún, nada: entonces se deducen de sus cartas. */
export function seleccionDe(e: Pick<EstadoClasico, 'opciones' | 'descartes' | 'cronologia' | 'jugadores'> & { mazo?: string[] }): Seleccion {
  if (e.opciones.mazos?.length) return seleccionValida(e.opciones)
  if (e.opciones.series?.length) return seleccionValida({ mazos: e.opciones.series })
  const ids = [...(e.mazo ?? []), ...e.descartes, ...e.cronologia, ...e.jugadores.flatMap((j) => j.mano)]
  const hay = new Set(ids.map((id) => (porId[id] ? mazoDe(porId[id]) : '')))
  return seleccionValida({ mazos: [...ORIGINALES.map((m) => m.id), ...Object.keys(cuentaPorMazo)].filter((m) => hay.has(m)) })
}
