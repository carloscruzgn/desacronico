// Genera src/lib/iconos.ts con la familia unificada «Sello de Cartulina» (48x48, trazo 2 en tinta).
// Todos los iconos son SVG geométricos dibujados a mano (ya no depende de láminas externas de Recraft).
//
// Uso: node scripts/iconos-lamina.mjs > src/lib/iconos.ts

const LADO = 48
const P = 'var(--principal)',
  S = 'var(--secundario)',
  A = 'var(--acento)',
  T = 'var(--tinta)'
const CONTORNO = 'stroke="var(--tinta)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"'

const puerta =
  `<rect x="13" y="6" width="24" height="36" rx="3.5" fill="${S}" ${CONTORNO}/>` +
  `<path d="M19 6h14a3.5 3.5 0 0 1 3.5 3.5V42H19z" fill="${A}" ${CONTORNO}/>`

const altavoz =
  `<path d="M6 18h8l11-8v28l-11-8H6z" fill="${P}" ${CONTORNO}/>` +
  `<rect x="6" y="18" width="7" height="12" rx="1.5" fill="${S}" ${CONTORNO}/>`

const ICONOS = {
  local:
    `<rect x="8" y="13" width="18" height="26" rx="3" transform="rotate(-12 17 26)" fill="${S}" ${CONTORNO}/>` +
    `<rect x="22" y="13" width="18" height="26" rx="3" transform="rotate(12 31 26)" fill="${A}" ${CONTORNO}/>` +
    `<rect x="15" y="9" width="18" height="27" rx="3" fill="${P}" ${CONTORNO}/>` +
    `<circle cx="24" cy="22.5" r="4.2" fill="${A}" ${CONTORNO}/>`,
  linea:
    `<rect x="5" y="15" width="15" height="27" rx="3.5" fill="${S}" ${CONTORNO}/>` +
    `<rect x="28" y="15" width="15" height="27" rx="3.5" fill="${P}" ${CONTORNO}/>` +
    `<path d="M10 36h5M33 36h5M14 10.5c5.5-5 14.5-5 20 0" fill="none" ${CONTORNO}/>` +
    `<circle cx="24" cy="11.5" r="3.2" fill="${A}" ${CONTORNO}/>`,
  juega:
    `<rect x="5" y="9" width="38" height="30" rx="4" fill="${S}" ${CONTORNO}/>` +
    `<path d="M19 17.5v13l12-6.5z" fill="${P}" ${CONTORNO}/>` +
    `<path d="M9 14h30M9 34h30" fill="none" ${CONTORNO}/>`,
  reglas:
    `<path d="M24 13c-5-3-11-3.5-17-2.5v26c6-1 12-.5 17 2.5z" fill="${P}" ${CONTORNO}/>` +
    `<path d="M24 13c5-3 11-3.5 17-2.5v26c-6-1-12-.5-17 2.5z" fill="${P}" ${CONTORNO}/>` +
    `<path d="M30 10.5V24l3-2.5 3 2.5V10.5" fill="${A}" ${CONTORNO}/>` +
    `<path d="M11 19.5h8M11 25.5h8" fill="none" ${CONTORNO}/>`,
  sonido: altavoz + `<path d="M31 18a8 8 0 0 1 0 12M36 13a15 15 0 0 1 0 22" fill="none" ${CONTORNO}/>`,
  sonidoUno: altavoz + `<path d="M32 18a8 8 0 0 1 0 12" fill="none" ${CONTORNO}/>`,
  sonidoApagado:
    altavoz +
    `<path d="M31 18l10 12M41 18L31 30" fill="none" stroke="${A}" stroke-width="4.2" stroke-linecap="round"/>` +
    `<path d="M31 18l10 12M41 18L31 30" fill="none" ${CONTORNO}/>`,
  instalar:
    `<rect x="12" y="5" width="24" height="38" rx="4.5" fill="${S}" ${CONTORNO}/>` +
    `<path d="M21 13h6v9h4.5L24 31.5 16.5 22H21z" fill="${A}" ${CONTORNO}/>` +
    `<path d="M19 37h10" fill="none" ${CONTORNO}/>`,
  repartir:
    `<rect x="7" y="16" width="22" height="25" rx="3.5" fill="${S}" ${CONTORNO}/>` +
    `<rect x="17" y="8" width="22" height="25" rx="3.5" transform="rotate(10 28 20)" fill="${P}" ${CONTORNO}/>` +
    `<path d="M22 18h11M22 23h7" fill="none" ${CONTORNO}/>`,
  sala:
    puerta +
    `<path d="M15.5 24.5h15v6h-3.5v-2.5h-2.5V30h-3v-2H15.5a5.2 5.2 0 1 1 0-3.5z" fill="${P}" ${CONTORNO}/>` +
    `<circle cx="10.8" cy="26.3" r="1.7" fill="${T}"/>`,
  unirse: puerta + `<path d="M5 24h12v-4.5L26 26.5 17 33.5V29H5z" fill="${P}" ${CONTORNO}/>`,
  // La pantalla grande del aula, con una cronología: «Crear en pantalla grande».
  aula:
    `<rect x="5" y="8" width="38" height="25" rx="3.5" fill="${S}" ${CONTORNO}/>` +
    `<rect x="11" y="14" width="7" height="12" rx="1.5" fill="${P}" ${CONTORNO}/>` +
    `<rect x="20.5" y="16" width="7" height="10" rx="1.5" fill="${A}" ${CONTORNO}/>` +
    `<rect x="30" y="14" width="7" height="12" rx="1.5" fill="${P}" ${CONTORNO}/>` +
    `<path d="M24 33v7M15 40h18" fill="none" ${CONTORNO}/>`,
  lamina:
    `<rect x="7" y="9" width="34" height="32" rx="3.5" fill="${S}" ${CONTORNO}/>` +
    `<rect x="12" y="15" width="7" height="12" rx="1.5" fill="${P}" ${CONTORNO}/>` +
    `<rect x="20.5" y="19" width="7" height="12" rx="1.5" fill="${A}" ${CONTORNO}/>` +
    `<rect x="29" y="15" width="7" height="12" rx="1.5" fill="${P}" ${CONTORNO}/>` +
    `<path d="M12 35h24" fill="none" ${CONTORNO}/>`,
  // «Gira el móvil para jugar»: el móvil de pie y la flecha del giro. En el aviso, .movil se anima: sale tumbado y se
  // pone de pie (src/App.svelte).
  girar:
    `<path d="M3.01 25.7A23 23 0 0 1 14.5 6.58L13 3.98l9.29 2.36-3.79 7.17-1.5-2.6A18 18 0 0 0 8.01 25.87z" fill="${A}" ${CONTORNO}/>` +
    `<g class="movil"><rect x="17" y="12" width="18" height="29" rx="4" fill="${S}" ${CONTORNO}/>` +
    `<path d="M22 36h8" fill="none" ${CONTORNO}/></g>`,
}

console.log(`// Generado por scripts/iconos-lamina.mjs: no se edita a mano.
// Familia «Sello de Cartulina» en cuadro de ${LADO}x${LADO}. El contorno va en tinta (2 px), sobre cualquier fondo.
export const ICONOS = ${JSON.stringify(ICONOS, null, 2)} as const
export type NombreIcono = keyof typeof ICONOS
`)
