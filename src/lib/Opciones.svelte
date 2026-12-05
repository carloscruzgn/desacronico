<script lang="ts">
  // Ajustes de la partida: mazo, cartas iniciales y qué pasa al fallar. Sirve para la local y para la sala en línea.
  import { MANO_MAX, MANO_MIN, TOPE_MAX, TOPE_MIN, TOPE_PASO, topeValido } from '../../compartido/clasico'
  import type { Config } from '../../compartido/protocolo'
  import { ERAS, NOMBRE_ERA } from '../../compartido/tipos'
  import { cartasElegidas, mazoDe, ORIGINALES, porMazo } from '../../compartido/mazos'
  import { flip } from 'svelte/animate'
  import { cubicOut } from 'svelte/easing'
  import { fade } from 'svelte/transition'
  import { barajar } from '../../compartido/clasico'
  import Carta from './Carta.svelte'
  import { cartas, enLista } from './datos'
  import AjustesSonido from './AjustesSonido.svelte'
  import ElegirMazos from './ElegirMazos.svelte'
  import { dura } from './movimiento'

  interface Props {
    config: Config
    /** Solo lectura: lo ven así los que no son el anfitrión. */
    fija?: boolean
    oncambio: (c: Config) => void
  }
  let { config, fija = false, oncambio }: Props = $props()

  // La carta que enseña cada mazo en el montón: una cualquiera de las suyas.
  const muestras: Record<string, (typeof cartas)[number]> = {}
  for (const c of barajar([...cartas])) muestras[mazoDe(c)] ??= c
  /** El montón enseña hasta cinco mazos, uno por carta. */
  const elegidos = $derived(config.mazos.filter((id) => muestras[id]).slice(0, 5))
  const total = $derived(cartasElegidas(cartas, config.mazos, config.edades).length)
  const n = $derived(config.opciones.cartasIniciales)
  const tope = $derived(topeValido(config.opciones.topeCronologia))

  /** Lo elegido en una línea: los nombres si son pocos; si no, cuántos de cada bloque. */
  const resumen = $derived.by(() => {
    if (config.mazos.length <= 4) return enLista(config.mazos.map((id) => porMazo[id]?.titulo ?? id))
    const o = config.mazos.filter((id) => ORIGINALES.some((m) => m.id === id)).length
    const d = config.mazos.length - o
    return [o && `${o} ${o === 1 ? 'serie original' : 'series originales'}`, d && `${d} ${d === 1 ? 'mazo digital' : 'mazos digitales'}`].filter(Boolean).join(' y ')
  })
  const edades = $derived(
    config.edades.length === ERAS.length ? 'Todas las edades' : `Solo ${config.edades.length === 1 ? 'la Edad' : 'las edades'} ${enLista(config.edades.map((e) => NOMBRE_ERA[e]))}`,
  )
  let eligiendo = $state(false)
  const nombreGrupo = `fallo-${Math.random().toString(36).slice(2, 8)}`
  function opciones(o: Partial<Config['opciones']>) {
    oncambio({ ...config, opciones: { ...config.opciones, ...o } })
  }
</script>

<section>
  <h2>Mazo</h2>
  <div class="mazos">
    <div class="monton" aria-hidden="true">
      {#each elegidos as id, i (id)}
        <div class="hoja" animate:flip={{ duration: dura(350), easing: cubicOut }} transition:fade={{ duration: dura(200) }}>
          <div class="giro" style="--i: {i - (elegidos.length - 1) / 2}">
            <Carta carta={muestras[id]} imagen="mini" soloAnverso />
          </div>
        </div>
      {/each}
      <span class="total">{total}<small>cartas</small></span>
    </div>
    <p class="resumen">{resumen}<small>{edades}</small></p>
    {#if !fija}<button class="boton elegir" onclick={() => (eligiendo = true)}>Elegir mazos</button>{/if}
  </div>
</section>
{#if eligiendo}<ElegirMazos {config} {oncambio} oncerrar={() => (eligiendo = false)} />{/if}

<section>
  <h2>Ajustes</h2>
  <h3>Juego</h3>
  <div class="fila">
    <span>Cartas por jugador</span>
    <span class="contador">
      <button disabled={fija || n <= MANO_MIN} aria-label="Menos cartas por jugador" onclick={() => opciones({ cartasIniciales: n - 1 })}>−</button>
      <b aria-live="polite" aria-atomic="true"><span class="sr-only">Cartas por jugador: </span>{n}</b>
      <button disabled={fija || n >= MANO_MAX} aria-label="Más cartas por jugador" onclick={() => opciones({ cartasIniciales: n + 1 })}>+</button>
    </span>
  </div>
  <div class="fila">
    <span>Cronología completa<small class="nota">Fija el tope de cartas en la mesa</small></span>
    <span class="contador">
      <button disabled={fija || tope <= TOPE_MIN} aria-label="Menos cartas en la cronología completa" onclick={() => opciones({ topeCronologia: tope - TOPE_PASO })}>−</button>
      <b aria-live="polite" aria-atomic="true"><span class="sr-only">Cronología completa con </span>{tope}<span class="sr-only"> cartas</span></b>
      <button disabled={fija || tope >= TOPE_MAX} aria-label="Más cartas en la cronología completa" onclick={() => opciones({ topeCronologia: tope + TOPE_PASO })}>+</button>
    </span>
  </div>
  <!-- Botones de opción nativos: las flechas cambian de opción, como en cualquier formulario. -->
  <fieldset class="fallo" disabled={fija}>
    <legend class="sr-only">Tras fallo</legend>
    <label>
      <input type="radio" name={nombreGrupo} value="descartar" checked={config.opciones.alFallar === 'descartar'} onchange={() => opciones({ alFallar: 'descartar' })} />
      <b>Tras fallo, se descarta</b>
      <span>La carta sale de la mesa y se roba otra.</span>
    </label>
    <label>
      <input type="radio" name={nombreGrupo} value="recolocar" checked={config.opciones.alFallar === 'recolocar'} onchange={() => opciones({ alFallar: 'recolocar' })} />
      <b>Tras fallo, se recoloca</b>
      <span>La carta se queda en su sitio correcto y se roba otra.</span>
    </label>
  </fieldset>

  <!-- El sonido es de cada aparato, no de la partida: se puede cambiar aunque los ajustes sean del anfitrión. -->
  <h3>Sonido</h3>
  <AjustesSonido />
</section>

<style>
  h2 {
    margin: 1.4em 0 0.5em;
    font-size: 1.25rem;
    border-bottom: 1px solid rgb(235 233 217 / 0.25);
    padding-bottom: 0.2em;
  }
  /* Los apartados de Ajustes: sin filete, pequeños, en mayúsculas de verdad (no versalitas falsas). */
  h3 {
    margin: 1.1em 0 0.5em;
    font-family: var(--ui);
    font-weight: 700;
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--gris-claro);
  }
  h2 + h3 { margin-top: 0.6em; }
  small {
    font-family: var(--ui);
    font-style: italic;
    font-size: 0.95rem;
    color: var(--gris-claro);
    margin-left: 0.3em;
  }

  /* El mazo de la partida: una carta de cada mazo elegido, el total, lo elegido en una línea y el botón que abre
     «Elegir mazos». */
  .mazos {
    display: grid;
    gap: 6px;
  }
  .monton {
    --ancho: min(21vw, 92px);
    position: relative;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    height: calc(var(--ancho) * 1.383 + 30px);
    padding-top: 12px;
    border-radius: var(--radio-hoja, 14px);
    background: rgb(0 0 0 / 0.2);
    /* el abanico de la portada se cierra aquí y esto se pliega en el mazo de la mesa (App) */
    view-transition-name: baraja;
  }
  .hoja {
    margin: 0 calc(var(--ancho) * -0.24);
  }
  .giro {
    transform-origin: 50% 170%;
    transform: rotate(calc(var(--i) * 7deg));
    transition: transform 0.35s var(--curva-deslizar);
  }
  .total {
    position: absolute;
    left: 50%;
    bottom: 6px;
    translate: -50%;
    z-index: 2;
    display: flex;
    align-items: baseline;
    gap: 5px;
    padding: 0 12px;
    border-radius: 999px;
    background: var(--papel);
    color: var(--tinta);
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.5);
    font-weight: 700;
    font-variant-numeric: lining-nums tabular-nums;
    font-size: 1.25rem;
    line-height: 1.5;
  }
  .total small {
    margin: 0;
    font-weight: 400;
    font-style: normal;
    color: #55544c;
    font-size: 0.85rem;
  }

  .resumen {
    display: grid;
    gap: 2px;
    margin: 6px 0 2px;
    font-size: 1.08rem;
    line-height: 1.3;
  }
  .resumen small {
    margin: 0;
    font-style: normal;
  }
  .elegir { justify-self: start; }

  .fila {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 10px;
    font-size: 1.08rem;
  }
  .fila .nota {
    display: block;
    margin: 0.15em 0 0;
    font-style: normal;
    font-size: 0.9rem;
    line-height: 1.25;
  }
  .contador {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .contador b {
    min-width: 1.6em;
    text-align: center;
    font-weight: 700;
    font-variant-numeric: lining-nums tabular-nums;
    font-size: 1.4rem;
  }
  .contador button {
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 50%;
    background: var(--b2-fondo);
    color: var(--b2-texto);
    box-shadow:
      inset 0 0 0 1px var(--b2-borde),
      0 3px 0 var(--b2-canto);
    font-size: 1.4rem;
    cursor: pointer;
  }

  .fallo {
    display: grid;
    /* una al lado de otra en cualquier móvil; con el texto muy grande, una debajo de otra */
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
    gap: 8px;
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .fallo label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    text-align: left;
    border: 0;
    border-radius: var(--radio-ficha, 8px);
    background: transparent;
    line-height: 1.25;
    cursor: pointer;
  }
  .fallo b {
    font-weight: 700;
    font-size: 1.05rem;
  }
  .fallo span {
    font-size: 0.95rem;
    color: var(--gris-claro);
  }
  .fallo label {
    position: relative;
    opacity: 0.6;
    transition:
      background 0.15s,
      color 0.15s;
  }
  /* Elegir no es una ficha: la opción elegida, en mostaza; la otra, sin resaltar. */
  .fallo label:has(input:checked) {
    opacity: 1;
    background: var(--acento);
    color: var(--tinta);
  }
  .fallo label:has(input:checked) span { color: #3a3a35; }
  /* el botón de opción de verdad no se ve: lo dibuja la etiqueta */
  .fallo input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }
  .fallo label:has(input:focus-visible) {
    outline: 2px solid var(--foco);
    outline-offset: 2px;
  }
  .fallo:disabled label { cursor: default; }

  button:disabled { cursor: default; }
  .contador button:disabled { opacity: 0.35; }
</style>
