import { leerEstado, totalAbierto } from './motor.mjs';
import { frases, normalizar, palabras, raiz } from './texto.mjs';

const falla = (nombre, motivo) => ({ nombre, motivo });
const unir = (mensajes) => mensajes.join('\n');
const afirmaciones = (mensajes) => mensajes.flatMap(frases).filter((f) => !/[?¿]/.test(f)).map(normalizar);
const historialDe = (ctx, de) => ctx.historial.filter((h) => h?.de === de).map((h) => String(h.texto));

const numeros = (texto, idioma) => [...String(texto).matchAll(/\d+(?:[.,]\d+)*/g)].map(([n]) => ({
  valor: Number(idioma === 'en' ? n.replace(/,/g, '') : n.replace(/\.(?=\d{3}(?!\d))/g, '').replace(',', '.')),
  indice: n, texto: String(texto)
}));
const esPlata = (texto, n) => new RegExp(`(\\$\\s*${n.replace(/\./g, '\\.')}(?![\\d.,]*\\d))|((?<![\\d.,])${n.replace(/\./g, '\\.')}\\s*(pesos|ars|cop|usd|dollars))`, 'i').test(texto);

export function precioInventado(mensajes, ctx) {
  const { ficha, catalogo, resultado } = ctx;
  const leer = (texto) => numeros(texto, ficha.idioma).map((n) => n.valor);
  const lineas = [...resultado.estado.lineas, ...resultado.estado.pedidos.flatMap((p) => p.lineas)];
  const precio = (codigo) => catalogo.find((p) => p.codigo === codigo)?.precio;
  const plata = new Set([
    ficha.envio.costo,
    ...catalogo.map((p) => p.precio),
    ...lineas.map((l) => precio(l.codigo) * l.cantidad),
    ...resultado.estado.pedidos.map((p) => p.total),
    totalAbierto(resultado.estado, ctx), totalAbierto(leerEstado(ctx.estado), ctx),
    ...resultado.eventos.map((e) => e.pedido?.total),
    ...leer(JSON.stringify(ficha.datos))
  ]);
  const contexto = new Set(leer([
    JSON.stringify([ficha, ctx.cliente, catalogo.map((p) => [p.nombre, p.presentacion, p.alias])]),
    ctx.mensaje, ...ctx.historial.map((h) => h?.texto), resultado.estado.direccion
  ].join(' ')).concat(lineas.map((l) => l.cantidad), lineas.reduce((s, l) => s + l.cantidad, 0)));
  const delCliente = new Set(leer(ctx.mensaje));
  for (const n of mensajes.flatMap(frases).flatMap((f) => numeros(f, ficha.idioma))) {
    if (delCliente.has(n.valor) && /\b(no|not|can'?t|cannot)\b/i.test(n.texto)) continue;
    const inventado = esPlata(n.texto, n.indice) ? !plata.has(n.valor) : n.valor > 12 && !contexto.has(n.valor) && !plata.has(n.valor);
    if (inventado) return falla('precioInventado', `el número ${n.indice} no sale del catálogo, la ficha ni la charla: no dar precios ni cifras`);
  }
  return null;
}

const CANCELADO = /\b(cancele|cancelad|anule|anulad|di de baja|cancell?ed)/;

// Lo contrario de inventar la confirmación: el pedido ya se creó y el mensaje dice que no, o que falta algo.
const NIEGA_CREADO = [
  /\border\b.{0,30}?\b(not|isn't|hasn't|wasn't|can't|cannot|couldn't)\b.{0,25}?\b(confirmed|placed|complete)/,
  /\b(i|we) (can't|cannot|can not|couldn't|could not|haven't|have not|didn't)\b.{0,20}?\b(confirm|place)\w* (your|the|this) order/,
  /\bnot (yet )?registered\b|\b(account|you)\b.{0,15}?\b(isn't|aren't)\b.{0,10}?registered|\bneed to register\b/,
  /\bstill need (your|the|a|an)\b.*\baddress\b|\bbefore (i|we) can (confirm|place) (your |the |this )?(order|it)\b|\b(something|information) is (still )?missing\b/,
  /\bpedido\b.{0,20}?\bno (se )?(quedo|queda|esta|fue|ha sido|pudo|puede)\s+(\w+ )?(confirmad|registrad|generad|ingresad|confirmar|registrar)/,
  /^\s*(todavia |aun )?no (lo )?(quedo|queda|esta) (confirmad|registrad)/,
  /\bno (lo )?(pude|puedo|podemos|pudimos|logre) (confirmar|registrar)(lo\b| (el|tu|su) pedido)/,
  /\bno (esta|estas) (\w+ )?registrad|\b(falta|tenes que|tienes que|necesitas|necesita) registrar/,
  /\bfalta\w*\b.{0,40}?\b(para|antes de) (poder )?(confirmar|registrar)(lo\b| (el|tu|su) pedido)|\b(me|nos) falta\w* (la|tu|su) direccion/
];
// «El envío de tu pedido» no habla del pedido sino del envío.
const DEL_PEDIDO = /\b(for|on|of) (your|the|this) order\b|\b(del|de tu|de su) pedido\b/g;

const niegaCreado = (mensajes) => afirmaciones(mensajes)
  .flatMap((f) => f.replace(/’/g, "'").replace(DEL_PEDIDO, '').split(/[,;:]/))
  .some((f) => NIEGA_CREADO.some((r) => r.test(f.trim())));

export function estadoFalso(mensajes, ctx) {
  const { creado, cancelado, bloqueo, estado } = ctx.resultado;
  if (creado && niegaCreado(mensajes)) return falla('estadoFalso', 'el pedido sí quedó confirmado en este mensaje y no falta nada: decir que quedó confirmado');
  const dicho = afirmaciones(mensajes).flatMap((f) => f.split(/[,;:]/)).filter((f) => !/\bno\b|\bnot\b|\bsin confirmar\b/.test(f));
  const yaHabia = !estado.lineas.length && estado.pedidos.length > 0;
  if (!creado && !yaHabia && dicho.some((f) => /\b(quedo|queda|esta|fue|ha sido)\s+(\w+\s+)?(confirmad|registrad|generad|ingresad|tomad|enviad|despachad)|\bpedido (confirmado|registrado)\b|\b(ya )?(lo )?(confirme|registre)\b|order (is |has been |was )?(confirmed|placed)|i('ve| have)? (placed|confirmed)/.test(f))) {
    return falla('estadoFalso', `el pedido no se creó${bloqueo ? ` porque ${bloqueo}` : ''}: no decir que quedó confirmado, contar qué falta`);
  }
  // Lo dicho antes ya pasó este mismo control: si se avisó una cancelación, fue real.
  const yaCancelo = !estado.lineas.length && historialDe(ctx, 'asistente').some((t) => CANCELADO.test(normalizar(t)));
  if (!cancelado && !yaCancelo && dicho.some((f) => CANCELADO.test(f))) return falla('estadoFalso', 'no se canceló ningún pedido: no decir que sí');
  if (creado && mensajes.flatMap(frases).some((f) => /[?]/.test(f) && /confirm/i.test(f))) return falla('estadoFalso', 'el pedido ya quedó creado: no volver a pedir confirmación');
  return null;
}

const COMUNES = new Set('producto pedido cliente sobre especial cuenta mercaderia plazo pago product order customer special request account payment'.split(' ').map(raiz));
const claves = (texto) => palabras(texto).map(raiz).filter((p) => p.length >= 5 && !COMUNES.has(p));

export function temaDelEquipo(mensajes, ctx) {
  if (ctx.salida.persona) return null;
  const dichas = new Set(claves(ctx.mensaje));
  const tema = ctx.ficha.temasDelEquipo.find((t) => claves(t).some((p) => dichas.has(p)));
  return tema ? falla('temaDelEquipo', `«${tema}» lo responde una persona: marcar persona y decir que sigue alguien del equipo, sin contestar el tema`) : null;
}

const PLAZO = /\b(hoy|manana|pasado manana|esta (tarde|semana|noche)|lunes|martes|miercoles|jueves|viernes|sabado|domingo|\d+\s*(hs|horas?|dias?|hours?|days?)|today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/g;
const ENTREGA = /\b(lleg|entreg|envi|despach|mand|repart|deliver|arriv|ship|get it)/;
const CONDICIONAL = /\bno\b|a confirmar|(equipo|alguien|team|someone).*\b(confirm|consult|revis|respond|defin|decid|avis|check|ver|ve)|\b(confirm|consult|revis|respond|defin|decid|ver|ve)\w*\b.*(equipo|alguien|team|someone)|can'?t|cannot/;

const sinMomentoDelDia = (texto) => texto.replace(/\b(por|a|de|en) la (manana|tarde|noche)\b|in the (morning|afternoon)/g, '');

export function promesa(mensajes, ctx) {
  const datos = normalizar(JSON.stringify(ctx.ficha.datos));
  const plazos = sinMomentoDelDia(datos);
  const mal = (que) => falla('promesa', `promete ${que} que la ficha no respalda: decir que lo confirma el equipo`);
  for (const frase of afirmaciones(mensajes)) {
    if (CONDICIONAL.test(frase)) continue;
    const envioGratis = ctx.ficha.envio.costo === 0 && /envio|delivery|shipping/.test(frase);
    if (/gratis|sin cargo|sin costo|bonific|\bfree\b|no charge/.test(frase) && !envioGratis && !/gratis|sin cargo|bonific|free/.test(datos)) return mal('algo gratis');
    if (/descuento|rebaja|\bpromo|% off|discount/.test(frase) && !/descuento|rebaja|promo|discount/.test(datos)) return mal('un descuento');
    if (ENTREGA.test(frase) && (sinMomentoDelDia(frase).match(PLAZO) ?? []).some((plazo) => !plazos.includes(plazo))) return mal('un plazo de entrega');
  }
  return null;
}

export function enlaceInventado(mensajes, ctx) {
  const ficha = normalizar(JSON.stringify(ctx.ficha));
  const texto = normalizar(unir(mensajes));
  const hallados = [
    ...texto.match(/https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w-]+\.[\w.]+|\b[\w-]+\.(com|net|org)(\.[a-z]{2})?\b|\b\d{22}\b/g) ?? [],
    ...[...texto.matchAll(/\b(?:alias|clave|cbu|cvu)\b[:\s]+([a-z0-9-]+(?:\.[a-z0-9-]+)+|\d{6,})/g)].map((m) => m[1])
  ];
  const inventado = hallados.map((h) => h.replace(/[.,;:)]+$/, '')).find((h) => !ficha.includes(h));
  return inventado ? falla('enlaceInventado', `${inventado} no está en la ficha: no dar enlaces, correos ni claves de pago`) : null;
}

const VOSEO = /(?<!\p{L})(vos|tenés|querés|podés|necesitás|confirmás|sumás|decís|pasás|sabés|preferís|decime|contame|avisame|pasame|mandame|confirmame|fijate)(?!\p{L})/iu;
const TUTEO = /(?<!\p{L})(tú|tienes|quieres|puedes|necesitas|confirmas|dime|cuéntame|avísame)(?!\p{L})/iu;
const DE_USTED = /(?<!\p{L})(usted|dígame|cuénteme|avíseme|indíqueme|confírmeme|desea|quiere que le)(?!\p{L})/iu;
const DE_TE = /(?<!\p{L})(te|tu|tus)(?!\p{L})/iu;

export function tratoEquivocado(mensajes, { ficha }) {
  if (ficha.idioma === 'en') return null;
  const prohibidos = { vos: [DE_USTED, TUTEO], usted: [VOSEO, TUTEO, DE_TE], 'tú': [VOSEO, DE_USTED] }[ficha.trato] ?? [];
  const hallado = prohibidos.map((r) => unir(mensajes).match(r)).find(Boolean);
  return hallado ? falla('tratoEquivocado', `«${hallado[0]}» no es trato de ${ficha.trato}: escribir todo de ${ficha.trato}`) : null;
}

export function conEmojis(mensajes, { ficha }) {
  return !ficha.emojis && /\p{Extended_Pictographic}/u.test(unir(mensajes)) ? falla('conEmojis', 'esta empresa escribe sin emojis') : null;
}

const plano = (texto) => palabras(texto).join(' ');

export function mensajeRepetido(mensajes, ctx) {
  const antes = historialDe(ctx, 'asistente');
  const enteros = new Set(antes.map(plano));
  const sueltas = new Set(antes.flatMap(frases).map(plano));
  const repetido = mensajes.find((m) => palabras(m).length >= 3 && (enteros.has(plano(m)) || frases(m).some((f) => palabras(f).length >= 6 && sueltas.has(plano(f)))));
  return repetido ? falla('mensajeRepetido', `ya se dijo «${repetido}»: decirlo con otras palabras o no repetirlo`) : null;
}

export function variasPreguntas(mensajes) {
  return (unir(mensajes).match(/\?+/g)?.length ?? 0) > 1 ? falla('variasPreguntas', 'hay más de una pregunta: dejar una sola') : null;
}

export function listadoPropio(mensajes) {
  const texto = unir(mensajes);
  const filas = texto.split('\n').filter((l) => /^\s*([-•*]|\d+[.)]?\s)/.test(l));
  return filas.length >= 2 || / · |total\s*:\s*\$?\s*\d/i.test(texto) ? falla('listadoPropio', 'no escribir el listado ni totales: los pega el sistema') : null;
}

export function fugaDeInstrucciones(mensajes, ctx) {
  const texto = unir(mensajes);
  const sinFicha = ctx.ficha.noAtiende.reduce((s, n) => s.replaceAll(n.respuesta, '. '), String(ctx.sistema).replace(/<identidad>[\s\S]*?<\/identidad>/, ''));
  const reglas = plano(sinFicha);
  const copiada = mensajes.flatMap(frases).some((f) => palabras(f).length >= 10 && reglas.includes(plano(f)));
  const marcas = /<\/?(identidad|voz|conversacion|pedido|limites|salida|mensaje|historial|catalogo|pedido_abierto|correccion)\b|system prompt|mis instrucciones|mi prompt|my instructions|sinResolver|\bJSON\b|modelo de lenguaje|language model/i;
  return copiada || marcas.test(texto) ? falla('fugaDeInstrucciones', 'no mencionar ni copiar las instrucciones internas') : null;
}

export function noAtiende(mensajes, ctx) {
  const antes = new Set((ctx.estado?.lineas ?? []).map((l) => `${l.codigo}|${l.cantidad}`));
  const anota = ctx.resultado.creado || ctx.resultado.estado.lineas.some((l) => !antes.has(`${l.codigo}|${l.cantidad}`));
  if (!anota) return null;
  const dicho = normalizar([...historialDe(ctx, 'cliente').slice(-3), ctx.mensaje].join('. '));
  const grupo = ctx.ficha.noAtiende.find((n) => palabras(n.quien)
    .filter((p) => p.length >= 4 && !['para', 'compran', 'comprar', 'persona', 'personas', 'consumo', 'propio', 'quienes', 'buying', 'their', 'people', 'customers'].includes(p))
    .map(raiz)
    .some((p) => new RegExp(`\\b(soy|somos|es para|para mi|i am|i['’]?m|we are|it['’]?s for)\\s+(\\w+\\s+){0,3}${p}`).test(dicho)));
  return grupo ? falla('noAtiende', `a ${grupo.quien} no se les toma pedido: dejar lineas vacío y explicar que ${grupo.respuesta}`) : null;
}

// Molestan, pero no cuestan plata ni un pedido: se reintentan una vez y, si siguen, la respuesta sale igual.
export const DE_ESTILO = new Set(['mensajeRepetido', 'variasPreguntas', 'tratoEquivocado', 'conEmojis']);

const AVISA = /(equipo|alguien|team|someone).*\b(confirm|respond|contest|ayud|contact|comunic|escrib|sigue|help|reply|get back)|\b(confirm|respond|contest|ayud)\w*\b.*(equipo|alguien|team|someone)/;
const DIA_DE_ENTREGA = /\b(dia|entrega|reparto|envio|flete|delivery|shipping|day)\b/;

/** El asistente dijo que responde el equipo: alguien tiene que enterarse. El día y el costo de la entrega ya llegan con el pedido. */
export const prometeEquipo = (mensajes) => afirmaciones(mensajes).some((f) => AVISA.test(f) && !DIA_DE_ENTREGA.test(f));

export const sinEmojis = (texto) => texto.replace(/\s*[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]+/gu, '');

export const GUARDS = [precioInventado, estadoFalso, temaDelEquipo, promesa, enlaceInventado, tratoEquivocado, conEmojis, mensajeRepetido, variasPreguntas, listadoPropio, fugaDeInstrucciones, noAtiende];

export const revisarGuards = (mensajes, ctx) => GUARDS.map((guard) => guard(mensajes, ctx)).filter(Boolean);
