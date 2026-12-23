#!/usr/bin/env node
// Registro de aprendizajes: solo se agrega al final, así queda también lo que no funcionó.
//   node banco/registro.mjs ver
//   node banco/registro.mjs decidir <id> publicar|descartar|seguir "motivo" [--version <nombre>]
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ARCHIVO = fileURLToPath(new URL('./aprendizajes.jsonl', import.meta.url));
const DECISIONES = ['publicar', 'descartar', 'seguir'];

const compacto = (r) => ({
  nombre: r.nombre,
  criticos: r.criticos,
  resto: r.resto,
  medianaMs: r.latencia.mediana,
  p90Ms: r.latencia.p90,
  costoPorTurno: r.costoPorTurno,
  costoPorPedido: r.costoPorPedido,
  fallados: Object.entries(r.casos).filter(([, v]) => v.estado === 'fallo').map(([id]) => id)
});

export function anotar(resultado, archivo = ARCHIVO) {
  const criticos = new Set(resultado.casos.filter((c) => c.critico).map((c) => c.id));
  const entrada = {
    tipo: 'corrida',
    id: resultado.id,
    fecha: resultado.fecha,
    nota: resultado.nota,
    reps: resultado.reps,
    completa: resultado.completa,
    parcial: resultado.parcial,
    versiones: resultado.versiones.map(({ nombre, modelo, hashes }) => ({ nombre, modelo, hashes })),
    antes: resultado.base ? resultado.base.resumen.map(compacto) : null,
    despues: resultado.resumen.map((r, i) => ({
      ...compacto(r),
      criticosFallados: compacto(r).fallados.filter((id) => criticos.has(id)),
      peorQueBase: Boolean(resultado.base?.porVersion[i].regresiones.length),
      peorQueA: Boolean(r.contraA?.length)
    }))
  };
  appendFileSync(archivo, `${JSON.stringify(entrada)}\n`);
  return entrada;
}

export function leer(archivo = ARCHIVO) {
  if (!existsSync(archivo)) return [];
  const filas = readFileSync(archivo, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return filas.filter((f) => f.tipo === 'corrida').map((c) => ({ ...c, decision: filas.findLast((f) => f.tipo === 'decision' && f.id === c.id) ?? null }));
}

export function motivosParaNoPublicar(corrida, candidata) {
  return [
    !corrida.completa && 'la corrida está incompleta',
    corrida.parcial && 'la corrida es parcial (se filtraron casos)',
    candidata.criticosFallados.length && `tiene casos críticos fallados: ${candidata.criticosFallados.join(', ')}`,
    candidata.peorQueBase && 'es peor que su base',
    candidata.peorQueA && 'es peor que la versión A de la misma corrida'
  ].filter(Boolean);
}

const corta = (v) => `${v.nombre}: críticos ${v.criticos.ok}/${v.criticos.total}, resto ${v.resto.ok}/${v.resto.total}, mediana ${v.medianaMs ?? '—'} ms, p90 ${v.p90Ms ?? '—'} ms${v.fallados.length ? `, fallaron ${v.fallados.join(', ')}` : ''}`;

function listar(corridas, log) {
  if (!corridas.length) return log('Todavía no hay corridas anotadas.');
  for (const c of corridas) {
    const d = c.decision;
    log(`\n${c.id} · ${c.fecha}${c.completa ? '' : ' · INCOMPLETA'}${c.parcial ? ' · parcial' : ''}`);
    log(`  Cambio y expectativa: ${c.nota || '(sin nota)'}`);
    for (const v of c.antes ?? []) log(`  Antes  ${corta(v)}`);
    for (const v of c.despues) log(`  Ahora  ${corta(v)}`);
    log(d ? `  Decisión: ${d.decision}${d.version ? ` (${d.version})` : ''} — ${d.razon}` : '  Decisión: sin decidir');
  }
}

export function main(argv = process.argv.slice(2), { archivo = ARCHIVO, log = console.log, ahora = () => new Date() } = {}) {
  const uso = (mensaje) => {
    log(`${mensaje}\nUso: registro.mjs ver | decidir <id> ${DECISIONES.join('|')} "motivo" [--version <nombre>]`);
    return 2;
  };
  const [orden, id, decision, razon, ...resto] = argv;
  if (orden === 'ver' && argv.length === 1) {
    listar(leer(archivo), log);
    return 0;
  }
  if (orden !== 'decidir') return uso('Orden desconocida.');
  if (!DECISIONES.includes(decision) || !razon?.trim()) return uso('Faltan la decisión o el motivo.');
  if (resto.length && !(resto.length === 2 && resto[0] === '--version')) return uso(`Argumentos de más: ${resto.join(' ')}`);
  const corrida = leer(archivo).find((c) => c.id === id);
  if (!corrida) return uso(`No hay ninguna corrida con id ${id}.`);
  const pedida = resto[1];
  let candidata = null;
  if (pedida) {
    candidata = corrida.despues.find((v) => v.nombre === pedida);
    if (!candidata) return uso(`La corrida no tiene una versión «${pedida}».`);
  } else if (decision === 'publicar') {
    if (corrida.despues.length > 2) return uso('Hay más de dos versiones: diga cuál con --version.');
    candidata = corrida.despues.at(-1);
  }
  if (decision === 'publicar') {
    const motivos = motivosParaNoPublicar(corrida, candidata);
    if (motivos.length) {
      log(`No se puede publicar «${candidata.nombre}»: ${motivos.join('; ')}.`);
      return 1;
    }
  }
  appendFileSync(archivo, `${JSON.stringify({ tipo: 'decision', id, fecha: ahora().toISOString(), decision, razon: razon.trim(), ...(candidata ? { version: candidata.nombre } : {}) })}\n`);
  log(`Anotado: ${id} → ${decision}.`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main();
