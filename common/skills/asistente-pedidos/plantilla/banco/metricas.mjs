export const META_MEDIANA_MS = 3000;
export const META_P90_MS = 6000;

/** Suenan mal, pero no cambian el pedido ni la atención. */
export const DE_ESTILO = new Set(['sin_repetir', 'una_pregunta', 'trato', 'sin_emojis', 'max_burbujas']);
const fallasDe = (e) => e.turnos.flatMap((t) => t.fallas ?? []);
const soloEstilo = (e) => e.estado === 'fallo' && fallasDe(e).length > 0 && fallasDe(e).every((f) => DE_ESTILO.has(f.tipo));

export const necesarias = (caso, reps) => (caso.critico ? reps : Math.ceil((reps * 2) / 3));

export function veredicto(caso, ejecuciones, reps) {
  const cuenta = (estado) => ejecuciones.filter((e) => e.estado === estado).length;
  const ok = cuenta('paso');
  const estilo = ejecuciones.filter(soloEstilo).length;
  const toleraEstilo = ok + estilo === reps && ok >= Math.ceil((reps * 2) / 3);
  const estado = ok >= necesarias(caso, reps) || toleraEstilo ? 'paso'
    : cuenta('fallo') > reps - necesarias(caso, reps) ? 'fallo'
      : cuenta('infra') ? 'infra' : 'incompleto';
  return { estado, ok, reps };
}

export function mediana(valores) {
  if (!valores.length) return null;
  const o = [...valores].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

export function percentil(valores, p) {
  if (!valores.length) return null;
  return [...valores].sort((a, b) => a - b)[Math.ceil((p / 100) * valores.length) - 1];
}

const dividir = (a, b) => (b ? a / b : null);
const suma = (lista, fn) => lista.reduce((total, x) => total + (fn(x) || 0), 0);

export function resumir(nombre, casos, ejecuciones, reps) {
  const turnos = ejecuciones.flatMap((e) => e.turnos);
  const validos = turnos.filter((t) => !t.infra);
  const ms = validos.map((t) => t.ms);
  const porCaso = Object.fromEntries(casos.map((c) => [c.id, veredicto(c, ejecuciones.filter((e) => e.caso === c.id), reps)]));
  const grupo = (critico) => {
    const suyos = casos.filter((c) => c.critico === critico);
    return { ok: suyos.filter((c) => porCaso[c.id].estado === 'paso').length, total: suyos.length };
  };
  const guards = {};
  const conEstilo = ejecuciones.filter((e) => fallasDe(e).some((f) => DE_ESTILO.has(f.tipo)));
  const porTipo = {};
  for (const f of conEstilo.flatMap(fallasDe)) if (DE_ESTILO.has(f.tipo)) porTipo[f.tipo] = (porTipo[f.tipo] ?? 0) + 1;
  for (const g of validos.flatMap((t) => t.guards)) guards[g.nombre] = (guards[g.nombre] ?? 0) + 1;
  const costo = suma(turnos, (t) => t.costo);
  const pedidos = suma(turnos, (t) => t.eventos.filter((e) => e.tipo === 'pedido_creado').length);
  const tokens = { entrada: suma(turnos, (t) => t.tokens?.entrada), salida: suma(turnos, (t) => t.tokens?.salida), cache: suma(turnos, (t) => t.tokens?.cache) };
  const med = mediana(ms);
  const p90 = percentil(ms, 90);
  return {
    nombre,
    criticos: grupo(true),
    resto: grupo(false),
    casos: porCaso,
    estilo: { conDetalle: conEstilo.length, total: ejecuciones.length, porTipo },
    latencia: { mediana: med, p90, cumpleMediana: med !== null && med <= META_MEDIANA_MS, cumpleP90: p90 !== null && p90 <= META_P90_MS },
    llamadasPorTurno: dividir(suma(validos, (t) => t.llamadas), validos.length),
    costo,
    costoPorTurno: dividir(costo, turnos.length),
    costoPorPedido: dividir(costo, pedidos),
    pedidos,
    tokens,
    parteCacheada: dividir(tokens.cache, tokens.entrada),
    guards,
    tasaRespaldo: dividir(validos.filter((t) => t.respaldo).length, validos.length),
    tasaTextoSeguro: dividir(validos.filter((t) => t.textoSeguro).length, validos.length),
    caidas: turnos.length - validos.length
  };
}

/** Casos que antes pasaban y ahora fallan. Una ejecución caída o sin correr no es regresión: deja la corrida incompleta. */
export function regresiones(antes, ahora) {
  return Object.entries(ahora.casos)
    .filter(([id, v]) => v.estado === 'fallo' && antes.casos[id]?.estado === 'paso')
    .map(([id, v]) => ({ caso: id, antes: `${antes.casos[id].ok}/${antes.casos[id].reps}`, ahora: `${v.ok}/${v.reps}` }));
}
