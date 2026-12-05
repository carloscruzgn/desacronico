<script lang="ts">
  // «Elegir mazos»: una hoja de papel con las cuatro edades arriba y, debajo, los mazos en dos bloques, los originales
  // y los de la edición digital por secciones. Cada cambio se aplica al momento (en la sala en línea lo ven todos).
  import { fade, fly } from 'svelte/transition'
  import type { Config } from '../../compartido/protocolo'
  import { DIGITALES, mazoDe, ORIGINALES, SECCIONES, type Mazo } from '../../compartido/mazos'
  import { ERAS, NOMBRE_ERA, type Era } from '../../compartido/tipos'
  import { capa, cerrarCapa } from './capas'
  import { cartas } from './datos'
  import { dura } from './movimiento'

  interface Props {
    config: Config
    oncambio: (c: Config) => void
    oncerrar: () => void
  }
  let { config, oncambio, oncerrar }: Props = $props()

  /** Cartas de cada mazo por edad. */
  const porEdad: Record<string, Record<Era, number>> = {}
  for (const c of cartas) {
    const m = (porEdad[mazoDe(c)] ??= { antigua: 0, media: 0, moderna: 0, contemporanea: 0 })
    m[c.era]++
  }
  const cuenta = (id: string, edades: Era[] = config.edades) => edades.reduce((n, e) => n + (porEdad[id]?.[e] ?? 0), 0)
  const total = $derived(config.mazos.reduce((n, id) => n + cuenta(id), 0))
  const n = $derived(config.mazos.length)
  const secciones = SECCIONES.map((s) => ({ nombre: s, mazos: DIGITALES.filter((m) => m.seccion === s) })).filter((s) => s.mazos.length)
  const color: Record<string, string> = { Comunicación: 'comunicacion', Social: 'social', Científico: 'cientifico', Arte: 'arte', Local: 'coria' }

  /** Aviso de una línea cuando se intenta dejar sin mazos o sin edades. */
  let aviso = $state('')
  let reloj: ReturnType<typeof setTimeout> | undefined
  function avisar(t: string) {
    aviso = t
    clearTimeout(reloj)
    reloj = setTimeout(() => (aviso = ''), 4000)
  }
  // Los mazos se guardan en el orden de la lista, para que el resumen salga siempre igual.
  const orden = [...ORIGINALES, ...DIGITALES].map((m) => m.id)
  function poner(mazos: string[]) {
    if (!mazos.length) return avisar('Tiene que quedar al menos un mazo')
    aviso = ''
    oncambio({ ...config, mazos: orden.filter((id) => mazos.includes(id)) })
  }
  const alternar = (m: Mazo) => poner(config.mazos.includes(m.id) ? config.mazos.filter((x) => x !== m.id) : [...config.mazos, m.id])
  function alternarSeccion(mazos: Mazo[]) {
    const ids = mazos.filter((m) => !m.pronto).map((m) => m.id)
    const llena = ids.every((id) => config.mazos.includes(id))
    poner(llena ? config.mazos.filter((id) => !ids.includes(id)) : [...config.mazos, ...ids])
  }
  function alternarEdad(e: Era) {
    const dentro = config.edades.includes(e)
    if (dentro && config.edades.length === 1) return avisar('Tiene que quedar al menos una edad')
    aviso = ''
    oncambio({ ...config, edades: ERAS.filter((x) => (x === e ? !dentro : config.edades.includes(x))) })
  }
  const llena = (mazos: Mazo[]) => mazos.filter((m) => !m.pronto).every((m) => config.mazos.includes(m.id))
</script>

{#snippet renglon(m: Mazo, serie: string)}
  {@const dentro = config.mazos.includes(m.id)}
  <button class="mazo" class:pronto={m.pronto} role="switch" aria-checked={dentro} disabled={m.pronto} onclick={() => alternar(m)}>
    <span class="lomo {serie}" aria-hidden="true"></span>
    <span class="nombre">
      <b>{m.titulo}</b>
      <span>{m.descripcion}</span>
    </span>
    {#if m.pronto}
      <i>Próximamente</i>
    {:else}
      <span class="cuenta">{cuenta(m.id)}<span class="sr-only"> cartas</span></span>
      <span class="palanca" aria-hidden="true"></span>
    {/if}
  </button>
{/snippet}

<div class="velo" transition:fade={{ duration: dura(200) }} onclick={cerrarCapa} role="presentation"></div>
<div class="hoja" role="dialog" aria-modal="true" aria-labelledby="mazos-titulo" use:capa={oncerrar} transition:fly={{ y: 80, duration: dura(280) }}>
  <header>
    <h2 id="mazos-titulo">Elegir mazos</h2>
    <button class="cerrar" aria-label="Cerrar" onclick={cerrarCapa}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  </header>

  <div class="cuerpo">
    <h3>Edades</h3>
    <div class="edades">
      {#each ERAS as e (e)}
        {@const dentro = config.edades.includes(e)}
        <button class="edad" class:dentro aria-pressed={dentro} onclick={() => alternarEdad(e)}>
          <span>{NOMBRE_ERA[e]}</span>
          <small>{config.mazos.reduce((s, id) => s + (porEdad[id]?.[e] ?? 0), 0)}<span class="sr-only"> cartas</span></small>
        </button>
      {/each}
    </div>

    <div class="bloque">
      <h3 class="titulo">Originales</h3>
      <span>Las cartas del juego impreso</span>
    </div>
    {#each ORIGINALES as m (m.id)}{@render renglon(m, m.serie)}{/each}

    <div class="bloque">
      <h3 class="titulo">Edición digital</h3>
      <span>36 cartas cada uno</span>
    </div>
    {#each secciones as s (s.nombre)}
      <div class="seccion">
        <h4><span class="punto {color[s.nombre]}" aria-hidden="true"></span>{s.nombre}</h4>
        <button class="todos" onclick={() => alternarSeccion(s.mazos)}>{llena(s.mazos) ? 'Quitar todos' : 'Todos'}<span class="sr-only"> de {s.nombre}</span></button>
      </div>
      {#each s.mazos as m (m.id)}{@render renglon(m, m.serie)}{/each}
    {/each}
  </div>

  <footer class="en-papel">
    <p class="aviso" role="status">{aviso}</p>
    <span class="total"><b>{total}</b><span>{total === 1 ? 'carta' : 'cartas'} en {n} {n === 1 ? 'mazo' : 'mazos'}</span></span>
    <button class="boton" data-foco onclick={cerrarCapa}>Listo</button>
  </footer>
</div>

<style>
  .velo {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgb(0 0 0 / 0.6);
  }
  .hoja {
    --foco: var(--tinta);
    position: fixed;
    z-index: 41;
    inset: auto 0 0;
    max-width: 520px;
    max-height: calc(100dvh - 24px);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    border-radius: var(--radio-hoja, 14px) var(--radio-hoja, 14px) 0 0;
    background: var(--grano-papel), var(--papel);
    color: var(--tinta);
    box-shadow: 0 -6px 30px rgb(0 0 0 / 0.45);
    font-family: var(--ui);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px 6px 20px;
  }
  h2 {
    margin: 0;
    font-size: 1.4rem;
    font-weight: 700;
  }
  .cerrar {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: 2px solid var(--tinta);
    background: none;
    cursor: pointer;
  }
  .cerrar svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: var(--tinta);
    stroke-width: 2.4;
    stroke-linecap: round;
  }
  .cuerpo {
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 0 20px 18px;
  }
  h3 {
    margin: 10px 0 8px;
    font-size: 0.85rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #4a4943;
  }

  /* Las edades: fichas que se encienden en mostaza. Con el texto grande, una debajo de otra. */
  .edades {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(max(8.5rem, 40%), 1fr));
    gap: 8px;
  }
  .edad {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 44px;
    padding: 0 12px;
    border: 0;
    border-radius: 8px;
    background: var(--papel-2);
    color: var(--tinta);
    box-shadow: inset 0 0 0 1px rgb(29 29 27 / 0.3);
    font: 500 1rem var(--ui);
    opacity: 0.6;
    cursor: pointer;
  }
  .edad.dentro {
    background: var(--acento);
    box-shadow: inset 0 0 0 2px var(--tinta);
    opacity: 1;
  }
  .edad small {
    font-size: 0.9rem;
    font-weight: 400;
  }

  /* Los dos bloques, con el título de imprenta y un filete de tinta. */
  .bloque {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    margin-top: 22px;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--tinta);
  }
  .bloque .titulo {
    margin: 0;
    font: 400 1.5rem var(--fell);
    letter-spacing: 0;
    text-transform: none;
    color: var(--tinta);
  }
  .bloque > span {
    font-size: 0.9rem;
    color: #4a4943;
    text-align: right;
  }
  .seccion {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 14px;
  }
  h4 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 0.85rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #4a4943;
  }
  .todos {
    min-height: 36px;
    padding: 0 4px;
    border: 0;
    background: none;
    color: var(--tinta);
    font: 400 0.95rem var(--ui);
    text-decoration: underline;
    cursor: pointer;
  }

  /* Cada mazo, un renglón con filete: su color, el nombre con la descripción, las cartas y la palanca. */
  .mazo {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
    border: 0;
    border-bottom: 1px solid rgb(29 29 27 / 0.18);
    background: none;
    color: var(--tinta);
    text-align: left;
    font-family: var(--ui);
    cursor: pointer;
  }
  .mazo.pronto { opacity: 0.55; cursor: default; }
  .lomo, .punto {
    flex: none;
    background: var(--fondo);
    box-shadow: inset 0 0 0 1px rgb(29 29 27 / 0.35);
  }
  .lomo { width: 10px; height: 40px; border-radius: 3px; }
  .punto { width: 12px; height: 12px; border-radius: 50%; }
  .comunicacion { --fondo: var(--comunicacion); }
  .social { --fondo: var(--social); }
  .cientifico { --fondo: var(--cientifico); }
  .mujer { --fondo: var(--mujer); }
  .coria { --fondo: var(--coria); }
  .arte { --fondo: var(--arte); }
  .nombre {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    line-height: 1.25;
  }
  .nombre b { font-weight: 500; font-size: 1.08rem; }
  .nombre span { font-size: 0.92rem; color: #4a4943; }
  .mazo i { font-size: 0.85rem; color: #4a4943; }
  .cuenta {
    min-width: 1.8em;
    text-align: right;
    font-size: 0.95rem;
    color: #4a4943;
    font-variant-numeric: tabular-nums;
  }
  /* La palanca, como la del sonido: en mostaza cuando el mazo entra. */
  .palanca {
    flex: none;
    position: relative;
    width: 44px;
    height: 26px;
    border-radius: 13px;
    background: rgb(29 29 27 / 0.16);
    transition: background 0.15s;
  }
  .palanca::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--papel-2);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.3);
    transition: translate 0.15s var(--curva-deslizar, ease-out), background 0.15s;
  }
  [aria-checked='true'] .palanca { background: var(--acento); }
  [aria-checked='true'] .palanca::after {
    translate: 18px 0;
    background: var(--tinta);
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px 12px;
    padding: 8px 20px calc(14px + env(safe-area-inset-bottom));
    border-top: 1px solid rgb(29 29 27 / 0.25);
  }
  .aviso {
    flex-basis: 100%;
    min-height: 1.2em;
    margin: 0;
    color: var(--fallo);
    font-size: 0.95rem;
    font-weight: 500;
  }
  .aviso:empty { min-height: 0; }
  .total {
    display: flex;
    flex-direction: column;
    line-height: 1.1;
  }
  .total b {
    font: 400 1.9rem var(--fell);
    font-variant-numeric: lining-nums;
  }
  .total span { font-size: 0.92rem; color: #4a4943; }
</style>
