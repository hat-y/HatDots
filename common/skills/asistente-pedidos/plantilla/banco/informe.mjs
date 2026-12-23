#!/usr/bin/env node
// Informe HTML autocontenido de una corrida: node banco/informe.mjs [resultado.json] [--abrir]
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { META_MEDIANA_MS, META_P90_MS } from './metricas.mjs';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LETRAS = 'ABCDEF';
const ESTADOS = { paso: ['ok', 'Pasa'], fallo: ['er', 'Falla'], infra: ['wa', 'Caída de infraestructura'], incompleto: ['wa', 'Sin terminar'] };
const usd = (n) => (n === null ? '—' : `US$ ${n.toFixed(5)}`);
const ms = (n) => (n === null ? '—' : `${(n / 1000).toFixed(2)} s`);
const pct = (n) => (n === null ? '—' : `${(n * 100).toFixed(0)} %`);

const ESTILO = `:root{--bg:#f3f3f3;--w:#fff;--tx:#181818;--mu:#514f4d;--bd:#c9c9c9;--ln:#e5e5e5;--bl:#0176d3;--okbg:#eaf5ee;--ok:#1b5632;--erbg:#fdecee;--er:#8e0412;--wabg:#fff4e5;--wa:#5c3200}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--tx);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1180px;margin:0 auto;padding:16px}h1{font-size:20px}h2{font-size:16px;margin:24px 0 8px}h3{font-size:14px;margin:0}
.verdict,.card{background:var(--w);border:1px solid var(--bd);border-radius:4px;padding:12px;margin-bottom:10px}
.verdict.ok{background:var(--okbg);color:var(--ok)}.verdict.er{background:var(--erbg);color:var(--er)}.verdict.wa{background:var(--wabg);color:var(--wa)}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;background:var(--w)}th,td{border:1px solid var(--ln);padding:5px 8px;text-align:left}
.bar{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:10px}
.cols{display:flex;gap:10px;flex-wrap:wrap}.col{flex:1 1 300px;min-width:0;border:1px solid var(--ln);border-radius:4px;padding:8px}
.cl,.bot{border-radius:4px;padding:6px 8px;margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}.cl{background:#eef4ff}.bot{background:var(--bg)}
.fail{background:var(--erbg);color:var(--er);border-radius:4px;padding:4px 8px;font-size:13px}.meta{color:var(--mu);font-size:13px}
.ok{color:var(--ok)}.er{color:var(--er)}.wa{color:var(--wa)}
button{font:inherit;border:1px solid var(--bd);background:var(--w);border-radius:4px;padding:4px 10px;cursor:pointer}
button[aria-pressed=true]{background:var(--bl);border-color:var(--bl);color:#fff}
.letra{display:none}body.ciego .letra{display:inline}body.ciego .nombre,body.ciego .revela{display:none!important}
body.ciego .col{order:var(--orden)}`;

const GUION = `(() => {
const clave = 'comparador:' + document.body.dataset.corrida;
let votos = {};
try { votos = JSON.parse(localStorage.getItem(clave)) || {}; } catch {}
const casos = [...document.querySelectorAll('[data-caso]')];
const marcar = () => casos.forEach((caso) => caso.querySelectorAll('[data-voto]').forEach((b) => b.setAttribute('aria-pressed', String(votos[caso.dataset.caso] === b.dataset.voto))));
document.addEventListener('click', (e) => {
  const boton = e.target.closest('[data-voto]');
  if (!boton) return;
  votos[boton.closest('[data-caso]').dataset.caso] = boton.dataset.voto;
  try { localStorage.setItem(clave, JSON.stringify(votos)); } catch {}
  marcar();
});
const valor = (id) => Boolean(document.getElementById(id)?.checked);
document.addEventListener('change', () => {
  document.body.classList.toggle('ciego', valor('a-ciegas'));
  casos.forEach((caso) => { caso.hidden = (valor('solo-diferencias') && caso.dataset.difiere !== '1') || (valor('solo-fallas') && caso.dataset.falla !== '1'); });
});
document.getElementById('exportar')?.addEventListener('click', () => {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([JSON.stringify({ corrida: document.body.dataset.corrida, votos }, null, 2)], { type: 'application/json' }));
  enlace.download = 'votos-' + document.body.dataset.corrida + '.json';
  enlace.click();
  URL.revokeObjectURL(enlace.href);
});
marcar();
})();`;

function veredicto(r) {
  if (!r.completa) return ['wa', 'Corrida incompleta: no cuenta como aprobada', r.motivosIncompleta.join('; ')];
  const regresiones = r.base?.porVersion.flatMap((v) => v.regresiones) ?? [];
  const detalle = r.resumen.map((m) => `${m.nombre}: críticos ${m.criticos.ok}/${m.criticos.total}, resto ${m.resto.ok}/${m.resto.total}`).join(' · ');
  if (regresiones.length) return ['er', `Hay ${regresiones.length} regresión(es) contra la base`, `${regresiones.map((x) => x.caso).join(', ')}. ${detalle}`];
  return r.paso ? ['ok', 'Todo pasa', detalle] : ['er', 'No pasa: hay casos fallados', detalle];
}

function tabla(id, titulo, resumen, filas) {
  return `<section id="${id}" class="revela"><h2>${titulo}</h2><div class="scroll"><table><tr><th></th>${resumen.map((m) => `<th>${esc(m.nombre)}</th>`).join('')}</tr>${filas
    .map(([nombre, celda]) => `<tr><th>${esc(nombre)}</th>${resumen.map((m, i) => `<td>${esc(celda(m, i))}</td>`).join('')}</tr>`).join('')}</table></div></section>`;
}

function conversacion(ejecucion) {
  return ejecucion.turnos.map((t) => `<div class="cl">${esc(t.cliente)}</div>${t.burbujas.map((b) => `<div class="bot">${esc(b)}</div>`).join('')}
<div class="meta revela">${ms(t.ms)} · ${usd(t.costo)}${t.respaldo ? ' · respaldo' : ''}${t.textoSeguro ? ' · texto seguro' : ''}${t.guards.length ? ` · guards: ${esc(t.guards.map((g) => g.nombre).join(', '))}` : ''}</div>
${t.infra ? `<div class="fail revela">La llamada falló: ${esc(t.infra)}</div>` : ''}${t.fallas.map((f) => `<div class="fail revela">${esc(f.tipo)}: ${esc(f.mensaje)}</div>`).join('')}`).join('');
}

function tarjeta(r, caso) {
  const suyas = r.ejecuciones.filter((e) => e.caso === caso.id);
  const juicios = r.juez?.comparaciones.filter((c) => c.caso === caso.id) ?? [];
  const estados = r.resumen.map((m) => m.casos[caso.id]);
  const difiere = new Set(estados.map((e) => `${e.estado}${e.ok}`)).size > 1 || juicios.some((j) => j.ganador !== null);
  const falla = estados.some((e) => e.estado !== 'paso');
  // Orden a ciegas fijo por caso y corrida: la letra no delata la versión.
  const orden = r.versiones.map((_, i) => i).sort((a, b) => {
    const clave = (i) => createHash('sha256').update(`${r.id}|${caso.id}|${i}`).digest('hex');
    return clave(a).localeCompare(clave(b));
  });
  const columnas = r.versiones.map((v, i) => {
    const [clase, texto] = ESTADOS[estados[i].estado];
    const reps = suyas.filter((e) => e.version === i).sort((a, b) => a.rep - b.rep);
    return `<div class="col" style="--orden:${orden.indexOf(i)}"><h3><span class="nombre">${esc(v.nombre)}</span><span class="letra">${LETRAS[orden.indexOf(i)]}</span></h3>
<div class="${clase} revela">${texto} ${estados[i].ok}/${estados[i].reps}</div>
${reps.map((e, n) => `<details${n ? '' : ' open'}><summary>Repetición ${e.rep}</summary>${conversacion(e)}</details>`).join('')}</div>`;
  }).join('');
  const votos = r.versiones.length > 1
    ? `<div class="bar">Elijo: ${orden.map((i, pos) => `<button data-voto="${esc(r.versiones[i].nombre)}"><span class="nombre">${esc(r.versiones[i].nombre)}</span><span class="letra">${LETRAS[pos]}</span></button>`).join('')}<button data-voto="empate">Empate</button></div>`
    : '';
  const motivos = juicios.map((j) => `<div class="meta revela">Juez ${esc(j.modelo)}, rep ${j.rep}: ${j.ganador === null ? 'empate' : `gana ${esc(r.versiones[j.ganador].nombre)}`} — ${esc(j.motivo)}</div>`).join('');
  return `<article class="card" data-caso="${esc(caso.id)}" data-difiere="${difiere ? 1 : 0}" data-falla="${falla ? 1 : 0}">
<h3>${esc(caso.id)} · ${esc(caso.title)}</h3><div class="meta">${esc(caso.group)}${caso.critico ? ' · crítico' : ''}</div>
<div class="cols">${columnas}</div>${motivos}${votos}</article>`;
}

export function generarInforme(r) {
  const [clase, titulo, detalle] = veredicto(r);
  const juez = r.juez ? [['Juez: conversaciones ganadas', (m, i) => `${r.juez.porVersion[i].gana} (empates ${r.juez.empates})`]] : [];
  const comparar = r.versiones.length > 1;
  return `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Comparador de modelos · ${esc(r.id)}</title><style>${ESTILO}</style></head>
<body data-corrida="${esc(r.id)}"><main>
<h1>Comparador de modelos</h1>
<p class="meta">${esc(r.fecha)} · ${r.casos.length} casos · ${r.reps} repetición(es)${r.parcial ? ' · corrida parcial' : ''}${r.nota ? ` · ${esc(r.nota)}` : ''}</p>
<section id="veredicto" class="verdict ${clase} revela"><h2>${esc(titulo)}</h2><div>${esc(detalle)}</div>${(r.juez?.avisos ?? []).map((a) => `<div>${esc(a)}</div>`).join('')}</section>
${tabla('comparacion', 'Comparación', r.resumen, [
    ['Modelo', (m, i) => r.versiones[i].modelo],
    ['Críticos', (m) => `${m.criticos.ok}/${m.criticos.total}`],
    ['Conversaciones con un detalle de estilo', (m) => (m.estilo ? `${m.estilo.conDetalle} de ${m.estilo.total}` : '—')],
    ['Resto', (m) => `${m.resto.ok}/${m.resto.total}`],
    ['Guards', (m) => Object.entries(m.guards).map(([n, c]) => `${n}×${c}`).join(', ') || 'ninguno'],
    ['Respaldo', (m) => pct(m.tasaRespaldo)],
    ['Texto seguro', (m) => pct(m.tasaTextoSeguro)],
    ['Turnos caídos', (m) => m.caidas],
    ...juez
  ])}
${tabla('costos', 'Demora y costo', r.resumen, [
    [`Mediana (meta ${META_MEDIANA_MS / 1000} s)`, (m) => `${ms(m.latencia.mediana)} ${m.latencia.cumpleMediana ? '✓' : '✗'}`],
    [`p90 (meta ${META_P90_MS / 1000} s)`, (m) => `${ms(m.latencia.p90)} ${m.latencia.cumpleP90 ? '✓' : '✗'}`],
    ['Llamadas por turno', (m) => m.llamadasPorTurno?.toFixed(2) ?? '—'],
    ['Costo por turno', (m) => usd(m.costoPorTurno)],
    ['Costo por pedido creado', (m) => usd(m.costoPorPedido)],
    ['Tokens entrada / salida', (m) => `${m.tokens.entrada} / ${m.tokens.salida}`],
    ['Entrada en caché', (m) => pct(m.parteCacheada)]
  ])}
<section id="casos"><h2>Casos</h2>
<div class="bar">${comparar ? '<label><input type="checkbox" id="solo-diferencias"> Solo diferencias</label>' : ''}<label><input type="checkbox" id="solo-fallas"> Solo fallas</label>${comparar ? '<label><input type="checkbox" id="a-ciegas"> A ciegas</label><button id="exportar">Exportar mis votos</button>' : ''}</div>
${r.casos.map((c) => tarjeta(r, c)).join('\n')}
${r.omitidos.length ? `<div class="card"><h3>Casos omitidos</h3>${r.omitidos.map((o) => `<div class="meta">${esc(o.id)}: ${esc(o.motivo)}</div>`).join('')}</div>` : ''}
</section></main><script>${GUION}</script></body></html>
`;
}

export async function main(argv = process.argv.slice(2), { log = console.log, resultados = fileURLToPath(new URL('./resultados', import.meta.url)) } = {}) {
  const abrir = argv.includes('--abrir');
  let [archivo] = argv.filter((a) => a !== '--abrir');
  try {
    if (!archivo) {
      const ultimo = existsSync(resultados) && readdirSync(resultados).filter((f) => f.endsWith('.json')).sort().at(-1);
      if (!ultimo) throw new Error('no hay resultados; corra primero correr.mjs');
      archivo = path.join(resultados, ultimo);
    }
    const destino = path.resolve(`${archivo.replace(/\.json$/, '')}.html`);
    writeFileSync(destino, generarInforme(JSON.parse(readFileSync(archivo, 'utf8'))));
    log(abrir ? destino : `Informe: ${destino}`);
    return 0;
  } catch (error) {
    log(`Error: ${error.message}\nUso: node banco/informe.mjs [resultado.json] [--abrir]`);
    return 2;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main();
