// Lleva los mazos de la edición digital decididos en el artefacto «Mazos de desacrónico» a la web:
// sus cartas a compartido/cartas.json, sus años a compartido/anios.json y sus ilustraciones a public/cartas/.
//
// Lee de _local/ (solo está en el ordenador de Carlos): la lista de mazos de _local/artefacto-mazos/mazos/indice.json
// y, de cada mazo «decidido», las cartas que pasan de _local/mazo-<id>/decisiones.json.
//
// Las ilustraciones se recortan a 800 × 734 (la proporción de las originales) desde la imagen de origen de cada
// carta (miniaturas/<n>.jpg.bruta), con el mismo encuadre que la miniatura de 520 px que aprobó Carlos. Si la miniatura
// aprobada no sale de ese recorte (recortes a mano para tapar un año, imágenes alternativas), se amplía la aprobada:
// así nunca aparece algo que no se vio. Se lanza a mano: `node scripts/mazos-digitales.mjs`; con --todas rehace las imágenes.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const raiz = fileURLToPath(new URL('..', import.meta.url))
const local = path.join(raiz, '_local')
const artefacto = path.join(local, 'artefacto-mazos')
const destino = path.join(raiz, 'public', 'cartas')
const todas = process.argv.includes('--todas')
const ANCHO = 800, ALTO = 734, MINI_ANCHO = 260, MINI_ALTO = 239

const SERIE = { 'Comunicación': 'comunicacion', 'Social': 'social', 'Científico': 'cientifico', 'Arte': 'arte', 'Coria': 'coria' }
const ESQUINAS = [['br', 'tl'], ['bl', 'tr'], ['tr', 'bl'], ['tl', 'br'], ['bl', 'br'], ['tr', 'tl'], ['tl', 'tr'], ['br', 'bl']]
const era = (a) => (a <= 499 ? 'antigua' : a <= 1499 ? 'media' : a <= 1799 ? 'moderna' : 'contemporanea')
const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

// --- Créditos: «Autor | Procedencia» como en las originales, con la licencia cuando no es de dominio público.
const limpiarAutor = (s) => {
  let a = String(s ?? '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
  a = a.replace(/\[\[|\]\]|\[[^\]]*\]/g, '').replace(/\d\d:\d\d, .*?\(UTC\)/g, '').replace(/^(original file by|the original uploader was|original uploader was)\s+/i, '').replace(/\s*\.\s*$/, '')
  a = a.replace(/,\s*\d{3,4}\s*-\s*\d{3,4}\s*$/, '').replace(/\(\s*talk\s*\)/gi, '').replace(/\s+at\s+\w+\s+Wikipedia/i, '').replace(/\s*\((?:per|c\.)?[^)]*\d{3,4}[^)]*\)/g, '')
  a = a.split(/\s+[–—-]\s+|;|\s+,\s+|\s+at\s+\w+\.wikipedia|\s+\/\s+|\s+·\s+foto/)[0].trim()
  if (!a || /^(unknown|anonymous|anonyme|desconocido|al pie|author unknown|no machine-readable|onbekend|the artist is unknown|painter: unknown)/i.test(a)) return 'Anónimo'
  if (/^attributed to /i.test(a)) a = 'Atribuido a ' + a.slice(14)
  if (a.length > 40) a = a.split(/[,(.:]\s|\s+(?:from|por|for|with|note:|uploaded|distributed)\s/i).find((t) => t.trim().length > 2)?.trim() ?? a
  a = a.replace(/^(photo|photograph by|content providers\(s\)|probably)\s*:?\s*/i, '')
  return a.length > 40 ? a.slice(0, 40).replace(/\s+\S*$/, '') + '…' : a
}
const procedenciaCorta = (s) => {
  const p = String(s ?? '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/^web site of /i, '').replace(/[.\s]+$/, '').trim()
  if (!p || p.length > 38 || /http|own work|commons|upload|file|wikipedia|google|\[|\d{4}|flickr|img_|scan|donated|transferred|see below|extracted|unknown|^fuente$|^here$| , |www|\.org|\.uk|website|;|^\d/i.test(p)) return ''
  return p
}
function credito(im) {
  const lic = String(im.licencia ?? '').trim()
  const libre = /^(public domain|cc0)$/i.test(lic)
  const foto = /own work/i.test(im.procedencia ?? '')
  const autor = (foto ? '📷 ' : '') + limpiarAutor(im.artista)
  if (lic.startsWith('©')) return `${autor} | ${lic.replace(/ · foto .*/, '')}`
  const proc = procedenciaCorta(im.procedencia)
  if (libre) return proc && proc !== autor ? `${autor} | ${proc}` : autor
  return `${autor} | ${lic}`
}

// --- Imágenes
async function recorte(entrada, ancho, alto, foco) {
  const md = await sharp(entrada).metadata()
  if (foco && typeof foco === 'object') {
    const k = Math.max(ancho / md.width, alto / md.height), w = Math.max(ancho, Math.round(md.width * k)), h = Math.max(alto, Math.round(md.height * k))
    return sharp(entrada).resize(w, h).extract({ left: Math.round((w - ancho) * (foco.x ?? 0.5)), top: Math.round((h - alto) * (foco.y ?? 0.5)), width: ancho, height: alto })
  }
  return sharp(entrada).resize(ancho, alto, { fit: 'cover', position: foco ?? (md.height > md.width * 1.15 ? 'north' : 'centre') })
}
async function diferencia(a, b) {
  const [x, y] = await Promise.all([sharp(await a.toBuffer()).resize(130, 119).greyscale().raw().toBuffer(), sharp(b).resize(130, 119).greyscale().raw().toBuffer()])
  let d = 0
  for (let i = 0; i < x.length; i++) d += Math.abs(x[i] - y[i])
  return d / x.length
}

const indice = leer(path.join(artefacto, 'mazos', 'indice.json'))
const originales = leer(path.join(raiz, 'compartido', 'cartas.json')).filter((c) => !c.mazo)
const anios = leer(path.join(raiz, 'compartido', 'anios.json'))
for (const id of Object.keys(anios)) if (!/^\d+$/.test(id)) delete anios[id]
const nuevas = []
const ampliadas = []
fs.mkdirSync(path.join(destino, 'mini'), { recursive: true })

for (const m of indice.filter((m) => m.estado === 'decidido')) {
  const carpeta = path.join(local, 'mazo-' + m.id)
  const decisiones = leer(path.join(carpeta, 'decisiones.json'))
  const fichas = Object.fromEntries(leer(path.join(carpeta, 'fichas.json')).map((f) => [f.n, f]))
  const prefijo = leer(path.join(artefacto, 'mazos', m.id + '.json')).cartas[0].id.split('-')[0]
  const pasan = decisiones.cartas.filter((c) => c.estado === 'pasa').sort((a, b) => a.anio - b.anio || a.n - b.n)
  for (const c of pasan) {
    const id = `${prefijo}-${String(c.n).padStart(2, '0')}`
    const [logoAnverso, logoReverso] = ESQUINAS[nuevas.length % ESQUINAS.length]
    nuevas.push({ id, texto: c.texto, ambito: SERIE[m.serie], mazo: m.id, era: era(c.anio), logoAnverso, logoReverso, credito: credito(c.imagen) })
    anios[id] = [c.anio, c.circa ? 1 : 0]

    const grande = path.join(destino, id + '.webp'), mini = path.join(destino, 'mini', id + '.webp')
    const aprobada = path.join(artefacto, c.imagen.src)
    if (!todas && fs.existsSync(grande) && fs.statSync(grande).mtimeMs >= fs.statSync(aprobada).mtimeMs) continue
    const bruta = path.join(carpeta, 'miniaturas', c.n + '.jpg.bruta')
    const principal = /\/\d+\.jpg$/.test(c.imagen.src)
    let hecha = false
    if (principal && fs.existsSync(bruta)) {
      const foco = fichas[c.n]?.foco
      if ((await diferencia(await recorte(bruta, 520, 477, foco), aprobada)) < 3) {
        await (await recorte(bruta, ANCHO, ALTO, foco)).webp({ quality: 78 }).toFile(grande)
        hecha = true
      }
    }
    if (!hecha) {
      await sharp(aprobada).resize(ANCHO, ALTO, { kernel: 'lanczos3' }).webp({ quality: 80 }).toFile(grande)
      ampliadas.push(id)
    }
    await sharp(grande).resize(MINI_ANCHO, MINI_ALTO).webp({ quality: 70 }).toFile(mini)
  }
}

// Las originales también llevan su edad, para poder quitar del mazo las cartas de una edad.
const conEdad = originales.map((c) => ({ ...c, era: era(anios[c.id][0]) }))
fs.writeFileSync(path.join(raiz, 'compartido', 'cartas.json'), JSON.stringify([...conEdad, ...nuevas]))
const orden = Object.keys(anios).sort((a, b) => (/^\d+$/.test(a) && /^\d+$/.test(b) ? 0 : /^\d+$/.test(a) ? -1 : /^\d+$/.test(b) ? 1 : a < b ? -1 : 1))
fs.writeFileSync(path.join(raiz, 'compartido', 'anios.json'), JSON.stringify(Object.fromEntries(orden.map((k) => [k, anios[k]]))))
console.log(`${nuevas.length} cartas digitales; ampliadas desde la miniatura aprobada: ${ampliadas.length}${ampliadas.length ? ' (' + ampliadas.join(', ') + ')' : ''}`)
