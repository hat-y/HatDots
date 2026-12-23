import { armarTurno, armarCorreccion } from './prompt.mjs';
import { buscarCatalogo } from './catalogo.mjs';
import { aplicarTurno, leerEstado, listadoDe, totalAbierto, formatearPlata, esConfirmacionFirme, esAfirmacionSola } from './motor.mjs';
import { revisarGuards, prometeEquipo, sinEmojis, DE_ESTILO } from './guards.mjs';
import { frases, normalizar, palabras } from './texto.mjs';

const MENSAJE_MAXIMO = 4000;
const objeto = (properties) => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties) });

export const ESQUEMA = objeto({
  mensajes: { type: 'array', minItems: 1, maxItems: 2, items: { type: 'string' } },
  lineas: { type: 'array', items: objeto({ codigo: { type: 'string' }, cantidad: { type: 'integer' }, sede: { type: ['string', 'null'] } }) },
  sinResolver: { type: 'array', items: { type: 'string' } },
  confirma: { type: 'boolean' },
  cancela: { type: 'boolean' },
  retiro: { type: 'boolean' },
  direccion: { type: ['string', 'null'] },
  persona: { type: 'boolean' }
});

function productosUnicos(catalogo) {
  const nombres = catalogo.map((p) => normalizar(p.nombre));
  return new Set(catalogo.filter((p) => nombres.filter((n) => n === normalizar(p.nombre)).length === 1).map((p) => p.codigo));
}

export function prepararTurno({ ficha, catalogo, mensaje, historial, estado, cliente, ahora }) {
  const limpio = String(mensaje ?? '').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ' ').trim().slice(0, MENSAJE_MAXIMO);
  const charla = (Array.isArray(historial) ? historial : []).filter((h) => h && typeof h.texto === 'string');
  const quien = { nombre: '', institucion: null, ...cliente, sedes: Array.isArray(cliente?.sedes) ? cliente.sedes.filter(Boolean) : [] };
  const guardado = leerEstado(estado);
  const vigentes = guardado.lineas.filter((l) => catalogo.some((p) => p.codigo === l?.codigo));
  const actual = vigentes.length === guardado.lineas.length ? guardado : { ...guardado, lineas: vigentes, mostrado: false };
  const candidatos = buscarCatalogo(catalogo, { mensaje: limpio, historial: charla, estado: actual });
  const suma = totalAbierto(actual, { ficha, catalogo, cliente: quien });
  const contenido = limpio ? armarTurno({ acepta: actual.mostrado && !actual.pendientes.length && esAfirmacionSola(limpio, ficha.idioma), unicos: productosUnicos(catalogo), total: suma === null ? null : formatearPlata(suma, ficha), ficha, cliente: quien, estado: actual, candidatos, historial: charla, mensaje: limpio, ahora: new Date(ahora) }) : '';
  return { mensaje: limpio, historial: charla, estado: actual, cliente: quien, contenido };
}

export const mensajesDelModelo = (sistema, contexto, fallas = []) => {
  const motivos = fallas.filter((f) => f.nombre !== 'llamada');
  return [
    { role: 'system', content: sistema },
    { role: 'user', content: motivos.length ? `${contexto.contenido}\n${armarCorreccion(motivos)}` : contexto.contenido }
  ];
};

export const nuevaMedicion = (modelo) => ({ ms: 0, llamadas: 0, tokens: { entrada: 0, salida: 0, cache: 0 }, costo: 0, modelo, guards: [], respaldo: false, textoSeguro: false });

export function sumarConsumo(medicion, { tokens, costo } = {}) {
  for (const campo of Object.keys(medicion.tokens)) medicion.tokens[campo] += tokens?.[campo] ?? 0;
  medicion.costo += costo ?? 0;
}

export async function evaluarIntento({ ficha, catalogo, sistema, contexto, medicion, obtener }) {
  let revision;
  medicion.llamadas += 1;
  try {
    const respuesta = await obtener();
    sumarConsumo(medicion, respuesta);
    revision = revisarRespuesta({ ficha, catalogo, sistema, contexto, texto: respuesta.texto });
  } catch (error) {
    revision = { ok: false, fallas: [{ nombre: 'llamada', motivo: String(error?.message ?? error) }] };
  }
  medicion.guards.push(...revision.fallas);
  return revision;
}

function leerSalida(texto) {
  const desde = String(texto).indexOf('{');
  const salida = JSON.parse(String(texto).slice(desde, String(texto).lastIndexOf('}') + 1));
  const mensajes = salida.mensajes?.map((m) => String(m).trim()).filter(Boolean);
  if (!mensajes?.length || !Array.isArray(salida.lineas)) throw new Error('faltan mensajes o lineas');
  return {
    ...salida,
    mensajes: mensajes.length > 2 ? [mensajes[0], mensajes.slice(1).join(' ')] : mensajes,
    sinResolver: Array.isArray(salida.sinResolver) ? salida.sinResolver.map(String).filter((s) => s.trim()) : []
  };
}

function burbujasCon(mensajes, listado) {
  if (!listado) return mensajes;
  // Con listado, dos burbujas: lo que se dice, y el pedido con su pregunta al pie.
  const partes = mensajes.flatMap(frases);
  const pregunta = partes.filter((f) => f.includes('?')).join(' ');
  const antes = partes.filter((f) => !f.includes('?')).join(' ');
  return [...(antes ? [antes] : []), pregunta ? `${listado}\n${pregunta}` : listado];
}

/** Con el listado a la vista, repetir la misma pregunta de cierre suena a máquina y no agrega nada. */
function sinCierreRepetido(mensajes, { listado, historial }) {
  if (!listado) return mensajes;
  const plano = (f) => palabras(f).join(' ');
  const dichas = new Set(historial.filter((h) => h.de === 'asistente').flatMap((h) => frases(h.texto)).filter((f) => f.includes('?')).map(plano));
  return mensajes.map((m) => frases(m).filter((f) => !f.includes('?') || !dichas.has(plano(f))).join(' ')).filter(Boolean);
}

export function revisarRespuesta({ ficha, catalogo, sistema, contexto, texto }) {
  let salida;
  try {
    salida = leerSalida(texto);
  } catch {
    return { ok: false, fallas: [{ nombre: 'salida_invalida', motivo: 'responder solo el JSON pedido, con al menos un mensaje' }] };
  }
  const resultado = aplicarTurno({ ficha, catalogo, cliente: contexto.cliente, estado: contexto.estado, salida, mensaje: contexto.mensaje, historial: contexto.historial });
  salida.mensajes = sinCierreRepetido(salida.mensajes, { listado: resultado.listado, historial: contexto.historial });
  const fallas = [...resultado.problemas, ...revisarGuards(salida.mensajes, { ...contexto, ficha, catalogo, sistema, salida, resultado })];
  if (fallas.some((f) => !DE_ESTILO.has(f.nombre))) return { ok: false, fallas };
  const { fallos, ...estado } = resultado.estado;
  const { eventos } = resultado;
  if (!resultado.creado && !eventos.some((e) => e.tipo === 'persona') && prometeEquipo(salida.mensajes)) {
    eventos.push({ tipo: 'persona', motivo: 'el asistente dijo que responde el equipo' });
  }
  const mensajes = ficha.emojis ? salida.mensajes : salida.mensajes.map(sinEmojis);
  const lista = { burbujas: burbujasCon(mensajes, resultado.listado), estado, eventos };
  return fallas.length ? { ok: false, fallas, aceptable: lista } : { ok: true, fallas, ...lista };
}

const SEGURO = {
  vos: { disculpa: ['Se me complicó leer bien tu último mensaje.', 'Perdoná, no llegué a tomar lo último que mandaste.', 'Disculpá, eso último no lo pude cargar.'], falta: '¿Me repetís qué querés cambiar o agregar?', vacio: '¿Me decís qué producto necesitás y cuántas unidades?' },
  usted: { disculpa: ['No pude leer bien su último mensaje.', 'Disculpe, no alcancé a tomar lo último que envió.', 'Perdone, eso último no lo pude cargar.'], falta: '¿Me repite qué quiere cambiar o agregar?', vacio: '¿Me indica qué producto necesita y cuántas unidades?' },
  'tú': { disculpa: ['No pude leer bien tu último mensaje.', 'Perdona, no llegué a tomar lo último que mandaste.', 'Disculpa, eso último no lo pude cargar.'], falta: '¿Me repites qué quieres cambiar o agregar?', vacio: '¿Me dices qué producto necesitas y cuántas unidades?' },
  you: { disculpa: ['I could not quite read your last message.', 'Sorry, I missed what you just sent.', 'Apologies, I could not add that last part.'], falta: 'Could you tell me again what you want to change or add?', vacio: 'What product do you need, and how many units?' }
};

export function respuestaSegura({ ficha, catalogo, contexto }) {
  const voz = SEGURO[ficha.idioma === 'en' ? 'you' : ficha.trato] ?? SEGURO.usted;
  const { estado, historial, mensaje, cliente } = contexto;
  const dicho = normalizar(historial.map((h) => h.texto).join('\n'));
  const fallos = estado.fallos ?? 0;
  const disculpa = voz.disculpa.find((d) => !dicho.includes(normalizar(d))) ?? voz.disculpa[fallos % voz.disculpa.length];
  const listado = listadoDe(estado.lineas, { ficha, catalogo, cliente, retiro: estado.retiro, direccion: estado.direccion });
  const trabado = fallos > 0 || (estado.lineas.length > 0 && esConfirmacionFirme(mensaje, ficha.idioma) && /confirm|dale|^si\b|^yes\b|👍/.test(normalizar(mensaje)));
  return {
    burbujas: [disculpa, listado ? `${listado}\n${voz.falta}` : voz.vacio],
    // Sin «mostrado»: un «sí» posterior no puede confirmar un pedido al que le falta el cambio que no se pudo leer.
    estado: { ...estado, mostrado: false, fallos: fallos + 1 },
    eventos: trabado ? [{ tipo: 'persona', motivo: 'no se pudo responder y el cliente quedó trabado' }] : []
  };
}

export function pedirReenvio(ficha, esAudio) {
  if (ficha.idioma === 'en') return esAudio ? 'I could not make out the audio. Could you send it again or type it?' : 'I could not read the photo. Could you send it again or type it?';
  const que = esAudio ? 'No pude entender el audio.' : 'No pude leer la foto.';
  return `${que} ${{ vos: '¿Me lo mandás de nuevo o me lo escribís?', usted: '¿Me lo envía de nuevo o me lo escribe?', 'tú': '¿Me lo mandas de nuevo o me lo escribes?' }[ficha.trato] ?? '¿Me lo envía de nuevo o me lo escribe?'}`;
}
