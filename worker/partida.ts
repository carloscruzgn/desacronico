import { DurableObject } from 'cloudflare:workers'
import aniosJson from '../compartido/anios.json'
import { avatarLibre, esAvatar } from '../compartido/avatares'
import cartasJson from '../compartido/cartas.json'
import {
  abandonar,
  crear,
  jugar,
  MANO_MAX,
  MANO_MIN,
  topeValido,
  MAX_JUGADORES,
  OPCIONES,
  siguienteEnEmpezar,
  vistaDe,
  type Anios,
  type EstadoClasico,
  type Resultado,
} from '../compartido/clasico'
import type { Config, DelCliente, DelServidor, Sala } from '../compartido/protocolo'
import type { Carta } from '../compartido/tipos'
import { ambitosDe, cartasElegidas, seleccionValida } from '../compartido/mazos'

const anios = aniosJson as unknown as Anios
const cartas = cartasJson as Carta[]
const CADUCA = 24 * 60 * 60 * 1000

interface Asiento {
  /** Identificador secreto del dispositivo: permite volver a su sitio tras reconectar. */
  id: string
  nombre: string
  avatar?: string
}

interface Guardado {
  codigo: string
  partida: number
  fase: 'sala' | 'juego'
  asientos: Asiento[]
  config: Config
  estado: EstadoClasico | null
  /** Asiento que abrió la última partida: en la siguiente empieza el de detrás. Sin él, se echa a suertes. */
  empezo?: number
  /** Identificador del dispositivo que abrió la sala como pantalla grande del aula: no se sienta, sigue la
      partida y hace de anfitrión mientras está conectado. */
  pantalla?: string
}

const ID_VALIDO = /^[\w-]{8,64}$/
/** Lo más largo que puede ocupar un mensaje de un jugador: la configuración, que es lo mayor, no llega a 300. */
const MENSAJE_MAX = 4096

interface Etiqueta {
  id: string
  nombre: string
  avatar?: string
}

/** Una sala: sus jugadores, la configuración y la partida en curso. */
export class Partida extends DurableObject<Env> {
  private g: Guardado | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    ctx.blockConcurrencyWhile(async () => {
      this.g = (await ctx.storage.get<Guardado>('g')) ?? null
      // Salas guardadas antes de los mazos digitales: sus series pasan a ser mazos.
      if (this.g && !Array.isArray(this.g.config.mazos)) this.g.config = { ...this.g.config, ...seleccionValida(this.g.config), ambitos: ambitosDe(seleccionValida(this.g.config).mazos) }
    })
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const codigo = url.pathname.split('/')[3]

    if (request.method === 'POST') {
      if (this.g) return Response.json({ error: 'ocupada' }, { status: 409 })
      let pantalla: string | undefined
      try {
        const pedido = (await request.json()) as { pantalla?: unknown } | null
        if (typeof pedido?.pantalla === 'string' && ID_VALIDO.test(pedido.pantalla)) pantalla = pedido.pantalla
      } catch {
        // sin cuerpo: una sala normal
      }
      this.g = {
        pantalla,
        codigo,
        partida: 0,
        fase: 'sala',
        asientos: [],
        config: configInicial(),
        estado: null,
      }
      await this.guardar()
      return Response.json({ codigo })
    }

    if (request.headers.get('Upgrade') !== 'websocket') return Response.json({ existe: !!this.g })
    if (!this.g) return Response.json({ error: 'No existe esa sala' }, { status: 404 })

    const id = url.searchParams.get('id') ?? ''
    const nombre = (url.searchParams.get('nombre') ?? '').trim().slice(0, 14) || 'Jugador'
    if (!ID_VALIDO.test(id)) return Response.json({ error: 'Identificador no válido' }, { status: 400 })
    const pedido = url.searchParams.get('avatar')
    const avatar = esAvatar(pedido) ? pedido : undefined

    // Un dispositivo, una conexión: la nueva sustituye a la anterior.
    for (const ws of this.ctx.getWebSockets()) if (this.etiqueta(ws)?.id === id) ws.close(4000, 'sustituida')

    const par = new WebSocketPair()
    this.ctx.acceptWebSocket(par[1])
    par[1].serializeAttachment({ id, nombre, avatar } satisfies Etiqueta)
    // La pantalla del aula no se sienta: solo mira y reparte.
    if (id !== this.g.pantalla) this.sentar(id, nombre, avatar)
    await this.guardar()
    this.difundir()
    return new Response(null, { status: 101, webSocket: par[0] })
  }

  async webSocketMessage(ws: WebSocket, texto: string | ArrayBuffer) {
    const g = this.g
    const quien = this.etiqueta(ws)
    if (!g || !quien || typeof texto !== 'string' || texto.length > MENSAJE_MAX) return
    let m: DelCliente
    try {
      m = JSON.parse(texto)
    } catch {
      return
    }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return
    const sitio = g.asientos.findIndex((a) => a.id === quien.id)
    // Anfitrión efectivo: la pantalla del aula, si está conectada; si no, el primero de la lista que está
    // conectado. Si el 0 se va, otro puede seguir.
    const esPantalla = !!g.pantalla && quien.id === g.pantalla
    const anfitrion = esPantalla || (sitio >= 0 && sitio === this.anfitrion())
    let jugada: Resultado | undefined
    // Si algo falla a medias, la sala vuelve a como estaba: ni se guarda ni se difunde un estado a medio hacer.
    const antes = structuredClone(g)

    try {
      // «Otra partida»: vuelta a la sala y a repartir en el mismo paso, sin que nadie toque los ajustes.
      if (m.t === 'repetir') {
        if (!anfitrion || g.fase !== 'juego') return
        this.aLaSala()
        m = { t: 'empezar', sinAusentes: m.sinAusentes }
      }
      // Repartir sin los desconectados: se les quita de la sala antes (nunca a quien reparte).
      if (m.t === 'empezar' && m.sinAusentes && anfitrion && g.fase === 'sala') {
        const conectados = this.conectados()
        g.asientos = g.asientos.filter((a) => a.id === quien.id || conectados.has(a.id))
      }

      switch (m.t) {
        case 'config':
          if (anfitrion && g.fase === 'sala') g.config = validar(m.config)
          break

        case 'empezar': {
          if (!anfitrion || g.fase !== 'sala') break
          const ids = cartasElegidas(cartas, g.config.mazos, g.config.edades).map((c) => c.id)
          g.estado = crear(
            ids,
            g.asientos.map((a) => a.nombre),
            { ...g.config.opciones, mazos: g.config.mazos, edades: g.config.edades },
            Math.random,
            this.quienEmpieza(),
          )
          g.empezo = g.estado.inicial
          g.estado.jugadores.forEach((j, i) => (j.avatar = g.asientos[i].avatar))
          g.fase = 'juego'
          g.partida++
          break
        }

        case 'jugar': {
          if (g.fase !== 'juego' || !g.estado || sitio !== g.estado.turno) throw new Error('No es tu turno')
          const r = jugar(g.estado, anios, m.carta, m.posicion)
          g.estado = r.estado
          jugada = r.resultado
          break
        }

        case 'quitar': {
          if (!anfitrion || !Number.isInteger(m.jugador) || m.jugador === sitio || !g.asientos[m.jugador]) break
          if (g.fase === 'sala') g.asientos.splice(m.jugador, 1)
          else if (g.estado) g.estado = abandonar(g.estado, m.jugador).estado
          break
        }

        case 'abandonar':
          if (g.fase === 'juego' && g.estado && sitio >= 0) g.estado = abandonar(g.estado, sitio).estado
          break

        case 'avatar': {
          const avatar = m.avatar
          if (g.fase === 'sala' && sitio >= 0 && esAvatar(avatar) && !g.asientos.some((a, i) => i !== sitio && a.avatar === avatar)) g.asientos[sitio].avatar = avatar
          break
        }

        case 'otra':
          if (anfitrion && g.fase === 'juego') this.aLaSala()
          break

        case 'salir':
          if (g.fase === 'sala' && sitio >= 0) g.asientos.splice(sitio, 1)
          ws.close(1000, 'salir')
          break
      }
      // Si ya no queda nadie jugando (todos han abandonado o se les ha quitado), la partida no puede seguir:
      // vuelta a la sala de espera, donde se puede repartir otra.
      if (g.fase === 'juego' && g.estado && !g.estado.ganadores.length && g.estado.jugadores.every((j) => j.eliminado)) this.aLaSala()
    } catch (e) {
      this.g = antes
      this.enviar(ws, { t: 'error', mensaje: e instanceof Error ? e.message : 'Error' })
      return
    }

    await this.guardar()
    this.difundir(jugada)
  }

  webSocketClose(ws: WebSocket) {
    this.difundir(undefined, ws)
  }
  webSocketError(ws: WebSocket) {
    this.difundir(undefined, ws)
  }

  /** Nadie ha tocado la sala en un día: se borra. */
  async alarm() {
    for (const ws of this.ctx.getWebSockets()) ws.close(1001, 'caducada')
    this.g = null
    await this.ctx.storage.deleteAll()
  }

  /** Identificadores de los dispositivos conectados (sin la conexión `sin`, que se está cerrando). */
  private conectados(sin?: WebSocket): Set<string | undefined> {
    const abiertas = this.ctx.getWebSockets().filter((ws) => ws !== sin && ws.readyState === WebSocket.OPEN)
    return new Set(abiertas.map((ws) => this.etiqueta(ws)?.id))
  }

  /** La pantalla del aula está conectada: entonces reparte ella. */
  private mandaPantalla(sin?: WebSocket): boolean {
    return !!this.g?.pantalla && this.conectados(sin).has(this.g.pantalla)
  }

  /** El anfitrión efectivo entre los jugadores: el primer asiento conectado (-1 si no hay ninguno o si reparte
      la pantalla del aula). */
  private anfitrion(sin?: WebSocket): number {
    if (!this.g || this.mandaPantalla(sin)) return -1
    const conectados = this.conectados(sin)
    return this.g.asientos.findIndex((a) => conectados.has(a.id))
  }

  private etiqueta(ws: WebSocket): Etiqueta | null {
    return ws.deserializeAttachment() as Etiqueta | null
  }

  private async guardar() {
    await this.ctx.storage.put('g', this.g)
    await this.ctx.storage.setAlarm(Date.now() + CADUCA)
  }

  /** Da sitio al dispositivo: el suyo si ya lo tenía; uno nuevo solo en la sala de espera. */
  private sentar(id: string, nombre: string, avatar?: string) {
    const g = this.g!
    if (id === g.pantalla) return
    const mio = g.asientos.find((a) => a.id === id)
    if (mio) {
      if (g.fase === 'sala') mio.nombre = nombre
      mio.avatar ??= avatar
    } else if (g.fase === 'sala' && g.asientos.length < MAX_JUGADORES) {
      // Si su personaje ya lo tiene otro, se le da uno libre: en la mesa no hay dos monedas iguales.
      const usados = g.asientos.map((a) => a.avatar)
      g.asientos.push({ id, nombre, avatar: avatar && !usados.includes(avatar) ? avatar : avatarLibre(usados) })
    }
  }

  /** Quién abre la partida que se va a repartir: el siguiente al que abrió la anterior; en la primera, a suertes. */
  private quienEmpieza(): number | undefined {
    const g = this.g!
    return g.empezo === undefined ? undefined : siguienteEnEmpezar(g.empezo, g.asientos.length)
  }

  /** Vuelta a la sala de espera: los que miraban pasan a ser jugadores si caben. */
  private aLaSala() {
    const g = this.g!
    g.fase = 'sala'
    g.estado = null
    for (const ws of this.ctx.getWebSockets()) {
      const e = this.etiqueta(ws)
      if (e && ws.readyState === WebSocket.OPEN) this.sentar(e.id, e.nombre, e.avatar)
    }
  }

  private enviar(ws: WebSocket, m: DelServidor) {
    try {
      ws.send(JSON.stringify(m))
    } catch {
      // conexión ya cerrada
    }
  }

  /** Manda a cada dispositivo la foto de la sala. `sin` es una conexión que se está cerrando. */
  private difundir(jugada?: Resultado, sin?: WebSocket) {
    const g = this.g
    if (!g) return
    const abiertas = this.ctx.getWebSockets().filter((ws) => ws !== sin && ws.readyState === WebSocket.OPEN)
    const conectados = this.conectados(sin)
    const e = g.estado
    const fechas: Anios = {}
    // También las de las cartas falladas, que se repasan al final aunque los descartes se hayan vuelto a barajar.
    if (e) for (const id of [...e.cronologia, ...e.descartes, ...e.jugadores.flatMap((j) => j.falladas ?? [])]) fechas[id] = anios[id]
    const base = {
      codigo: g.codigo,
      partida: g.partida,
      fase: g.fase,
      anfitrion: this.anfitrion(sin),
      pantalla: !!g.pantalla,
      mandaPantalla: this.mandaPantalla(sin),
      jugadores: g.asientos.map((a) => ({ nombre: a.nombre, avatar: a.avatar ?? '', conectado: conectados.has(a.id) })),
      config: g.config,
      vista: e ? vistaDe(e) : null,
      fechas,
    }
    for (const ws of abiertas) {
      const id = this.etiqueta(ws)?.id
      const sitio = g.asientos.findIndex((a) => a.id === id)
      const sala: Sala = { ...base, tu: sitio < 0 ? null : sitio, eresPantalla: !!g.pantalla && id === g.pantalla }
      this.enviar(ws, { t: 'sala', sala, jugada })
    }
  }
}

function configInicial(): Config {
  const { mazos, edades } = seleccionValida(null)
  return { mazos, edades, ambitos: ambitosDe(mazos), opciones: { ...OPCIONES } }
}

function validar(c: Config): Config {
  const { mazos, edades } = seleccionValida(c)
  const n = Number(c?.opciones?.cartasIniciales)
  if (!mazos.length) throw new Error('Elige al menos un mazo')
  if (!edades.length) throw new Error('Elige al menos una edad')
  if (!Number.isInteger(n) || n < MANO_MIN || n > MANO_MAX) throw new Error('Número de cartas no válido')
  return {
    mazos,
    edades,
    ambitos: ambitosDe(mazos),
    opciones: {
      cartasIniciales: n,
      alFallar: c.opciones.alFallar === 'recolocar' ? 'recolocar' : 'descartar',
      topeCronologia: topeValido(c.opciones.topeCronologia),
    },
  }
}
