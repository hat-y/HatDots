#!/usr/bin/env node
// Banco de pruebas: medición de una versión o comparación A/B (hasta 6) con los mismos casos.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import path from 'node:path';
import { evaluarTurno } from './aserciones.mjs';
import { casosComunes, cargarPropios } from './casos-comunes.mjs';
import { resumir, regresiones, META_MEDIANA_MS, META_P90_MS } from './metricas.mjs';
import { juzgar } from './juez.mjs';
import { anotar } from './registro.mjs';

export const MODELO_JUEZ = 'google/gemini-3.6-flash';
const AQUI = fileURLToPath(new URL('.', import.meta.url));
const PLANTILLA = path.join(AQUI, '..');

const huella = (dato) => createHash('sha256').update(typeof dato === 'string' ? dato : JSON.stringify(dato)).digest('hex').slice(0, 16);

async function correrRep({ caso, rep, indice, version, ficha, catalogo, crearAsistente, llamar, gasto }) {
  const llamadas = [];
  const medida = async (pedido) => {
    const registro = { ok: false, costo: 0 };
    llamadas.push(registro);
    try {
      const r = await llamar(pedido);
      registro.ok = true;
      registro.costo = r?.costo || 0;
      return r;
    } catch (error) {
      registro.error = error.message;
      throw error;
    }
  };
  const turno = crearAsistente({ ficha, catalogo, version, llamar: medida });
  const ejecucion = { caso: caso.id, rep, version: indice, estado: 'paso', turnos: [], costo: 0 };
  const historial = [];
  let estado = null;
  for (const paso of caso.turnos) {
    if (gasto.agotado()) {
      ejecucion.estado = 'incompleto';
      break;
    }
    const desde = llamadas.length;
    const inicio = performance.now();
    let r = null;
    let error = null;
    try {
      r = await turno({ mensaje: paso.cliente, historial: historial.slice(), estado, cliente: caso.cliente });
    } catch (e) {
      error = e.message;
    }
    const reloj = Math.round(performance.now() - inicio);
    const suyas = llamadas.slice(desde);
    const medicion = r?.medicion;
    const caida = suyas.length > 0 && (suyas.every((x) => !x.ok) || (!suyas.at(-1).ok && (medicion?.textoSeguro || error)));
    const fila = {
      cliente: paso.cliente,
      burbujas: r?.burbujas ?? [],
      eventos: r?.eventos ?? [],
      ms: Number.isFinite(medicion?.ms) ? medicion.ms : reloj,
      llamadas: medicion?.llamadas ?? suyas.length,
      costo: Math.max(medicion?.costo || 0, suyas.reduce((s, x) => s + x.costo, 0)),
      tokens: medicion?.tokens ?? null,
      guards: medicion?.guards ?? [],
      respaldo: Boolean(medicion?.respaldo),
      textoSeguro: Boolean(medicion?.textoSeguro),
      fallas: []
    };
    ejecucion.turnos.push(fila);
    ejecucion.costo += fila.costo;
    gasto.sumar(fila.costo);
    if (caida) {
      fila.infra = suyas.filter((x) => x.error).map((x) => x.error).join(' · ') || error;
      ejecucion.estado = 'infra';
      break;
    }
    fila.fallas = error
      ? [{ tipo: 'turno', mensaje: `el turno falló: ${error}` }]
      : evaluarTurno(paso.aserciones, { burbujas: fila.burbujas, eventos: fila.eventos, estado: r.estado, medicion, ficha, catalogo, historial })
        .filter((x) => !x.ok).map(({ tipo, mensaje }) => ({ tipo, mensaje }));
    if (fila.fallas.length) ejecucion.estado = 'fallo';
    if (error) break;
    estado = r.estado;
    historial.push({ de: 'cliente', texto: paso.cliente }, ...fila.burbujas.map((texto) => ({ de: 'asistente', texto })));
  }
  return ejecucion;
}

/** Corre los casos y devuelve el resultado completo, sin tocar disco. `base` es un resultado anterior. */
export async function correr({ versiones, casos, reps = 1, ficha, catalogo, crearAsistente, llamar, tope = Infinity, paralelo = 1, juez = null, base = null, nota = '', omitidos = [], parcial = false, huellasPrompt = [], ahora = new Date() }) {
  const trabajos = [];
  for (let rep = 1; rep <= reps; rep++) {
    casos.forEach((caso, c) => {
      // Rotar quién va primero: la lentitud momentánea del proveedor no favorece a una versión.
      versiones.forEach((_, i) => {
        const indice = (i + c + rep - 1) % versiones.length;
        trabajos.push({ caso, rep, indice, version: versiones[indice] });
      });
    });
  }

  let gastado = 0;
  let peor = 0;
  let enVuelo = 0;
  let cortado = false;
  const gasto = { sumar: (n) => { gastado += n; }, agotado: () => gastado >= tope };
  const ejecuciones = [];
  let siguiente = 0;
  const obrero = async () => {
    while (siguiente < trabajos.length) {
      if (gasto.agotado() || gastado + peor * (enVuelo + 1) > tope) {
        cortado = true;
        return;
      }
      const posicion = siguiente++;
      enVuelo += 1;
      const hecha = await correrRep({ ...trabajos[posicion], ficha, catalogo, crearAsistente, llamar, gasto });
      enVuelo -= 1;
      peor = Math.max(peor, hecha.costo);
      if (hecha.estado === 'incompleto') cortado = true;
      ejecuciones[posicion] = hecha;
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, paralelo) }, obrero));
  const hechas = ejecuciones.filter(Boolean);

  const veredicto = juez && versiones.length > 1
    ? await juzgar({ versiones, ejecuciones: hechas, ficha, paralelo, ...juez, alcanza: (delJuez) => gastado + delJuez < tope })
    : null;

  const resumen = versiones.map((v, i) => resumir(v.nombre, casos, hechas.filter((e) => e.version === i), reps));
  for (const r of resumen.slice(1)) r.contraA = regresiones(resumen[0], r);

  let contraBase = null;
  if (base) {
    const elegidas = resumen.map((r) => base.resumen.find((b) => b.nombre === r.nombre) ?? base.resumen[0]);
    contraBase = { id: base.id, resumen: base.resumen, porVersion: resumen.map((r, i) => ({ contra: elegidas[i].nombre, regresiones: regresiones(elegidas[i], r) })) };
  }

  const caidas = hechas.filter((e) => e.estado === 'infra').length;
  const motivos = [
    cortado && `se llegó al tope de ${tope} USD`,
    caidas && `${caidas} ejecución(es) con fallas de infraestructura`
  ].filter(Boolean);
  const completa = !motivos.length;
  const paso = completa
    && resumen.every((r) => Object.values(r.casos).every((v) => v.estado === 'paso'))
    && !contraBase?.porVersion.some((v) => v.regresiones.length);

  return {
    id: ahora.toISOString().replace(/[:.]/g, '-'),
    fecha: ahora.toISOString(),
    nota,
    reps,
    parcial,
    completa,
    motivosIncompleta: motivos,
    paso,
    versiones: versiones.map((v, i) => ({
      nombre: v.nombre, modelo: v.modelo, respaldo: v.respaldo, razonamiento: v.razonamiento,
      hashes: { prompt: huellasPrompt[i] ?? null, version: huella(v), ficha: huella([ficha, catalogo]), casos: huella(casos) }
    })),
    casos: casos.map(({ id, title, group, critico }) => ({ id, title, group, critico })),
    omitidos,
    ejecuciones: hechas,
    resumen,
    base: contraBase,
    juez: veredicto,
    costoTotal: gastado + (veredicto?.costo ?? 0)
  };
}

function huellaPrompt(version, carpetaVersion, plantilla) {
  if (version.prompt) {
    const archivo = [carpetaVersion, plantilla].map((c) => path.resolve(c, version.prompt)).find((f) => existsSync(f));
    return archivo ? huella(readFileSync(archivo, 'utf8')) : null;
  }
  // Sin prompt propio, el prompt vive en el motor: cualquier cambio de sus módulos cambia la huella.
  const modulos = existsSync(plantilla) ? readdirSync(plantilla).filter((f) => f.endsWith('.mjs')).sort() : [];
  return huella(modulos.map((f) => readFileSync(path.join(plantilla, f), 'utf8')).join('\n'));
}

const USO = `Uso: node banco/correr.mjs [opciones]
  --version a.json   versión a medir; repetida (hasta 6) compara A/B. Por defecto ../version.json
  --reps N           repeticiones por caso (crítico: pasan todas; resto: 2 de 3)
  --caso id,..       solo esos casos (corrida parcial)
  --grupo x          solo ese grupo (corrida parcial)
  --juez             juez a ciegas (${MODELO_JUEZ}); --modelo-juez a,b para otros
  --base archivo     resultado anterior: muestra regresiones
  --tope USD         corta al llegar a ese costo (la corrida queda incompleta)
  --paralelo N       conversaciones a la vez
  --seco             lista los casos sin llamar a ningún modelo
  --nota "..."       qué cambió y qué se espera
Sale 0 solo si todo pasa, la corrida está completa y no hay regresiones; 1 si no; 2 si los argumentos están mal.`;

const OPCIONES = {
  version: { type: 'string', multiple: true }, reps: { type: 'string' }, caso: { type: 'string', multiple: true }, grupo: { type: 'string' },
  juez: { type: 'boolean' }, 'modelo-juez': { type: 'string' }, base: { type: 'string' }, tope: { type: 'string' }, paralelo: { type: 'string' },
  seco: { type: 'boolean' }, nota: { type: 'string' }, ayuda: { type: 'boolean' }
};

const leerJson = (archivo) => JSON.parse(readFileSync(archivo, 'utf8'));
const lista = (textos) => textos.flatMap((t) => String(t).split(',')).map((t) => t.trim()).filter(Boolean);

function numero(texto, porDefecto, nombre, entero) {
  if (texto === undefined) return porDefecto;
  const n = Number(texto);
  if (!(n > 0) || (entero && !Number.isInteger(n))) throw new Error(`--${nombre} debe ser un número${entero ? ' entero' : ''} mayor que 0`);
  return n;
}

function preparar(argv, deps) {
  const { values: o } = parseArgs({ args: argv, options: OPCIONES, strict: true });
  if (o.ayuda) return { ayuda: true };
  const plantilla = deps.plantilla ?? PLANTILLA;
  const reps = numero(o.reps, 1, 'reps', true);
  const tope = numero(o.tope, Infinity, 'tope');
  const paralelo = numero(o.paralelo, 1, 'paralelo', true);
  const archivos = o.version ?? [path.join(plantilla, 'version.json')];
  if (archivos.length > 6) throw new Error('como máximo 6 versiones');
  const versiones = archivos.map((archivo) => {
    const v = leerJson(archivo);
    if (!v.nombre || !v.modelo) throw new Error(`${archivo}: faltan «nombre» o «modelo»`);
    return v;
  });
  const huellasPrompt = versiones.map((v, i) => huellaPrompt(v, path.dirname(path.resolve(archivos[i])), plantilla));
  versiones.forEach((v, i) => {
    const previas = versiones.slice(0, i).filter((p) => p.nombre === v.nombre || p.nombre.startsWith(`${v.nombre} (`)).length;
    if (previas) versiones[i] = { ...v, nombre: `${v.nombre} (${previas + 1})` };
  });
  const ficha = deps.ficha ?? leerJson(path.join(plantilla, 'empresa.json'));
  const catalogo = deps.catalogo ?? leerJson(path.join(plantilla, 'catalogo.json'));
  const generados = deps.casos ? { casos: deps.casos, omitidos: [] } : casosComunes({ ficha, catalogo });
  const todos = [...generados.casos, ...(deps.casos ? [] : cargarPropios(path.join(AQUI, 'propios')))];
  const repetido = todos.find((c, i) => todos.findIndex((d) => d.id === c.id) !== i);
  if (repetido) throw new Error(`id de caso repetido: ${repetido.id}`);
  const ids = lista(o.caso ?? []);
  const falta = ids.find((id) => !todos.some((c) => c.id === id));
  if (falta) throw new Error(`no existe el caso ${falta}`);
  const casos = todos.filter((c) => (!ids.length || ids.includes(c.id)) && (!o.grupo || c.group === o.grupo));
  if (!casos.length) throw new Error('ningún caso coincide con el filtro');
  const base = o.base ? leerJson(o.base) : null;
  if (base && !base.resumen?.length) throw new Error(`${o.base} no es un resultado del banco`);
  const modelosJuez = o['modelo-juez'] ? lista([o['modelo-juez']]) : o.juez ? [MODELO_JUEZ] : null;
  return { o, plantilla, reps, tope, paralelo, versiones, huellasPrompt, ficha, catalogo, casos, omitidos: generados.omitidos, parcial: Boolean(ids.length || o.grupo), base, modelosJuez };
}

const pct = (n) => (n === null ? '—' : `${(n * 100).toFixed(0)}%`);
const usd = (n) => (n === null ? '—' : `${n.toFixed(5)} USD`);

function informar(r, log) {
  const titulo = new Map(r.casos.map((c) => [c.id, c.title]));
  for (const e of r.ejecuciones.filter((x) => x.estado === 'fallo' || x.estado === 'infra')) {
    const version = r.versiones[e.version].nombre;
    log(`\n${e.estado === 'infra' ? 'INFRAESTRUCTURA' : 'FALLA'} ${e.caso} · ${version} · rep ${e.rep} · ${titulo.get(e.caso)}`);
    e.turnos.forEach((t, i) => {
      log(`  cliente ${i + 1}: ${t.cliente}`);
      log(`  asistente ${i + 1}: ${t.burbujas.join(' ⏎ ').replace(/\n/g, ' ⏎ ')}`);
      if (t.infra) log(`    la llamada falló: ${t.infra}`);
      for (const f of t.fallas) log(`    - ${f.tipo}: ${f.mensaje}`);
    });
  }
  for (const m of r.resumen) {
    log(`\n== ${m.nombre} ==`);
    log(`Críticos ${m.criticos.ok}/${m.criticos.total} · resto ${m.resto.ok}/${m.resto.total}`);
    log(`Con algún detalle de estilo: ${m.estilo.conDetalle} de ${m.estilo.total} conversaciones${m.estilo.conDetalle ? ` (${Object.entries(m.estilo.porTipo).map(([t, n]) => `${t}×${n}`).join(', ')})` : ''}`);
    log(`Latencia por turno: mediana ${m.latencia.mediana ?? '—'} ms (meta ${META_MEDIANA_MS}: ${m.latencia.cumpleMediana ? 'cumple' : 'NO cumple'}) · p90 ${m.latencia.p90 ?? '—'} ms (meta ${META_P90_MS}: ${m.latencia.cumpleP90 ? 'cumple' : 'NO cumple'})`);
    log(`Llamadas por turno ${m.llamadasPorTurno?.toFixed(2) ?? '—'} · costo por turno ${usd(m.costoPorTurno)} · por pedido creado ${usd(m.costoPorPedido)}`);
    log(`Tokens ${m.tokens.entrada} de entrada (${pct(m.parteCacheada)} en caché), ${m.tokens.salida} de salida`);
    log(`Guards: ${Object.entries(m.guards).map(([n, c]) => `${n}×${c}`).join(', ') || 'ninguno'} · respaldo ${pct(m.tasaRespaldo)} · texto seguro ${pct(m.tasaTextoSeguro)}`);
  }
  if (r.juez) {
    log(`\nJuez (${r.juez.modelos.join(', ')}): ${r.juez.porVersion.map((v) => `${v.nombre} ${v.gana}`).join(' · ')} · empates ${r.juez.empates}${r.juez.fallas.length ? ` · ${r.juez.fallas.length} comparación(es) sin juicio por falla` : ''}`);
    for (const aviso of r.juez.avisos) log(`Aviso: ${aviso}`);
    if (r.juez.incompleto) log('Aviso: el juez llegó al tope de gasto y no comparó todo. Los aciertos no dependen de él.');
  }
  if (r.base) {
    r.base.porVersion.forEach((v, i) => {
      log(v.regresiones.length
        ? `\nRegresiones de ${r.versiones[i].nombre} contra ${v.contra}: ${v.regresiones.map((x) => `${x.caso} ${x.antes} → ${x.ahora}`).join(', ')}`
        : `\n${r.versiones[i].nombre}: sin regresiones contra ${v.contra}.`);
    });
  }
  if (!r.completa) log(`\nCORRIDA INCOMPLETA: ${r.motivosIncompleta.join('; ')}. No cuenta como aprobada.`);
  log(`\n${r.paso ? 'PASA' : 'NO PASA'} · costo total ${r.costoTotal.toFixed(4)} USD`);
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  const log = deps.log ?? console.log;
  let p;
  try {
    p = preparar(argv, deps);
  } catch (error) {
    log(`Error: ${error.message}\n\n${USO}`);
    return 2;
  }
  if (p.ayuda) {
    log(USO);
    return 0;
  }
  const turnos = p.casos.reduce((n, c) => n + c.turnos.length, 0) * p.reps * p.versiones.length;
  log(`${p.versiones.map((v) => v.nombre).join(' vs ')} · ${p.casos.length} casos · ${p.reps} rep(s) · ${turnos} turnos`);
  for (const om of p.omitidos) log(`Omitido ${om.id}: ${om.motivo}`);
  if (p.o.seco) {
    for (const c of p.casos) log(`  ${c.critico ? '[crítico] ' : ''}${c.id} (${c.group}, ${c.turnos.length} turnos) ${c.title}`);
    return 0;
  }
  const crearAsistente = deps.crearAsistente ?? (await import('../asistente.mjs')).crearAsistente;
  const llamar = deps.llamar ?? (await import('../llamar.mjs')).llamar;
  const resultado = await correr({
    ...p,
    crearAsistente,
    llamar,
    nota: p.o.nota ?? '',
    juez: p.modelosJuez && { modelos: p.modelosJuez, llamar },
    ...(deps.ahora ? { ahora: deps.ahora() } : {})
  });
  const carpeta = deps.resultados ?? path.join(AQUI, 'resultados');
  mkdirSync(carpeta, { recursive: true });
  const base = resultado.id;
  for (let n = 2; existsSync(path.join(carpeta, `${resultado.id}.json`)); n++) resultado.id = `${base}-${n}`;
  const archivo = path.join(carpeta, `${resultado.id}.json`);
  writeFileSync(archivo, JSON.stringify(resultado, null, 2));
  anotar(resultado, deps.registro);
  informar(resultado, log);
  log(`Resultado: ${archivo}\nInforme:   node banco/informe.mjs ${archivo}\nDecisión:  node banco/registro.mjs decidir ${resultado.id} publicar|descartar|seguir "motivo"`);
  return resultado.paso ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main();
