import { esCodigo, LETRAS } from '../compartido/protocolo'

export { Partida } from './partida'

/** Un código al azar. Los bytes que no caben enteros en las 19 letras se descartan, para que todas salgan igual. */
function codigoAlAzar(): string {
  const tope = 256 - (256 % LETRAS.length)
  let codigo = ''
  while (codigo.length < 4) {
    for (const x of crypto.getRandomValues(new Uint8Array(8))) if (x < tope && codigo.length < 4) codigo += LETRAS[x % LETRAS.length]
  }
  return codigo
}

/** Las peticiones de un navegador traen su origen: solo se atienden las de la propia web (no las de otra página
    que intente crear salas o abrir conexiones por su cuenta). Sin origen (no es un navegador) se dejan pasar. */
function deLaWeb(request: Request, url: URL): boolean {
  const origen = request.headers.get('Origin')
  if (!origen) return true
  try {
    return new URL(origen).host === url.host
  } catch {
    return false
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)
    const partes = url.pathname.split('/') // '', 'api', 'partida', CÓDIGO, ...

    if (url.pathname === '/api/salud') return Response.json({ ok: true })
    if (url.pathname.startsWith('/api/') && !deLaWeb(request, url)) return Response.json({ error: 'Origen no permitido' }, { status: 403 })

    // Crear una sala: se prueba con códigos al azar hasta dar con uno libre. El cuerpo, si lo hay, dice qué
    // dispositivo es la pantalla del aula.
    if (url.pathname === '/api/partida' && request.method === 'POST') {
      if (Number(request.headers.get('Content-Length') ?? 0) > 512) return Response.json({ error: 'Petición demasiado grande' }, { status: 413 })
      const cuerpo = (await request.text()).slice(0, 512)
      for (let intento = 0; intento < 6; intento++) {
        const codigo = codigoAlAzar()
        const sala = env.PARTIDA.get(env.PARTIDA.idFromName(codigo))
        const r = await sala.fetch(new Request(`${url.origin}/api/partida/${codigo}`, { method: 'POST', body: cuerpo || undefined }))
        if (r.ok) return r
      }
      return Response.json({ error: 'No se pudo crear la sala' }, { status: 503 })
    }

    // Consultar si existe (GET) o conectarse por WebSocket (GET …/ws).
    if (partes[2] === 'partida' && esCodigo(partes[3] ?? '') && request.method === 'GET') {
      return env.PARTIDA.get(env.PARTIDA.idFromName(partes[3])).fetch(request)
    }

    return Response.json({ error: 'No encontrado' }, { status: 404 })
  },
} satisfies ExportedHandler<Env>
