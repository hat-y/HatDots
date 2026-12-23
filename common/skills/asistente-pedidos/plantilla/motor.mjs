import { normalizar, palabras, raiz } from './texto.mjs';

const CANTIDAD_MAXIMA = 10000;

export const estadoInicial = () => ({ lineas: [], pendientes: [], retiro: false, mostrado: false, pedidos: [] });

export function leerEstado(estado) {
  const base = estadoInicial();
  if (!estado || typeof estado !== 'object') return base;
  for (const campo of ['lineas', 'pendientes', 'pedidos']) if (!Array.isArray(estado[campo])) estado = { ...estado, [campo]: base[campo] };
  if (estado.direccion !== undefined && typeof estado.direccion !== 'string') estado = { ...estado, direccion: undefined };
  return { ...base, ...estado };
}

/** Sin sucursales, sin registro obligatorio y con envío, la única forma de saber a dónde va es que el cliente lo diga. */
export function necesitaDireccion({ ficha, cliente, retiro }) {
  return !ficha.requiereRegistro && !cliente.sedes?.length && !retiro;
}

/** El cliente la escribió: todos sus números y la mayoría de sus palabras están en sus mensajes. */
function direccionEscrita(direccion, textos) {
  const partes = palabras(direccion);
  const dichas = new Set(textos.flatMap(palabras));
  return partes.length >= 2 && partes.filter((p) => /\d/.test(p)).every((p) => dichas.has(p)) && partes.filter((p) => dichas.has(p)).length * 3 >= partes.length * 2;
}

const mismaDireccion = (a, b) => palabras(a ?? '').join(' ') === palabras(b ?? '').join(' ');

export function formatearPlata(monto, { pais }) {
  const [miles, decimal] = pais === 'US' ? [',', '.'] : ['.', ','];
  const [entero, resto] = (Number.isInteger(monto) && pais !== 'US' ? String(monto) : monto.toFixed(2)).split('.');
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, miles);
  return `${pais === 'US' ? '$' : '$ '}${conMiles}${resto ? decimal + resto : ''}`;
}

const NO_FIRME = {
  es: [/\b(no|nunca) (lo |la |me )?(confirm|mand|envi|quier|hag|carg)/, /\b(todavia|aun) no\b/, /\b(pero|salvo|excepto|depende|capaz|quizas?|tal vez|espera|aguanta)\b/, /\b(siempre que|siempre y cuando|con tal|solo si|a menos|cuando|antes de)\b/, /\b(manana|despues|luego|mas tarde|ahora)\b.*\b(confirmo|aviso|digo)\b/, /\b(mas tarde|otro dia)\b/],
  en: [/\b(if|unless|but|maybe|wait|when|before|depends|later|perhaps)\b/, /\bas long as\b/, /\b(not yet|don'?t|do not|hold on|let me|i'?ll)\b/]
};
// En español «si» sin acento es a la vez «sí» y el condicional: solo cuenta como sí cuando cierra la idea o lo sigue una afirmación.
const SI_AFIRMATIVO = /\bsi(?=\s*([,.!;]|$)|\s+(confirmo|confirmado|dale|claro|por favor|porfa|gracias|ok|perfecto|correcto|mandalo|envialo|senor|senora|esta (bien|perfecto|ok)|asi (esta|va)))/g;

export function esConfirmacionFirme(texto, idioma = 'es') {
  const t = normalizar(texto).trim();
  if (!t || /[?¿]|👎/.test(t)) return false;
  if (NO_FIRME[idioma === 'en' ? 'en' : 'es'].some((r) => r.test(t))) return false;
  return idioma === 'en' || !/\bsi\b/.test(t.replace(SI_AFIRMATIVO, ''));
}

const AFIRMA = new Set('si sisi sip confirmo confirmado dale ok oka okay okey listo mandalo mandelo envialo envielo perfecto correcto 👍 yes yep yeah sure confirm confirmed'.split(' '));
const ACOMPANA = new Set('nomas no mas de una claro asi esta bien va genial joya buenisimo por favor porfa gracias muchas todo eso es el pedido lo it s its looks good great go ahead please thanks thank you sounds that right the order all'.split(' '));

/** Solo afirma, sin pedir ni preguntar nada: es una pista para el agente, que igual decide según lo que se venía hablando. */
export function esAfirmacionSola(texto, idioma = 'es') {
  const partes = normalizar(texto).match(/[a-z0-9]+|👍/gu) ?? [];
  return partes.length <= 8 && partes.some((p) => AFIRMA.has(p)) && partes.every((p) => AFIRMA.has(p) || ACOMPANA.has(p)) && esConfirmacionFirme(texto, idioma);
}

const QUITA = /\b(sac|quit|borr|elimin|anul|cancel|sin|no quiero|nada|deja|remove|drop|delete|take (off|out)|without|cancel)/;
const RESUMEN = /\b(resumen|que (tengo|llevo|va|hay en)|como (va|quedo|viene)|mostra|muestr|total|cuanto (es|sale|va|seria)|summary|show me|what('?s| is| do).*(order|total)|how much)/;

const REPITE = /\b(mismo|misma|repet|otra vez|de nuevo|igual que|same|again|repeat)/;

function nombrado(producto, texto) {
  const dichas = new Set(palabras(texto).map(raiz));
  return [producto.nombre, ...(producto.alias ?? [])].some((n) => palabras(n).some((p) => p.length >= 4 && dichas.has(raiz(p))));
}

const clave = (l) => `${l.codigo}|${l.sede ?? ''}`;
const firma = (lineas) => lineas.map((l) => `${clave(l)}|${l.cantidad}`).sort().join(';');

function validarLineas(crudas, catalogo, sedes) {
  const problemas = [];
  const porClave = new Map();
  for (const cruda of crudas) {
    const producto = catalogo.find((p) => String(p.codigo) === String(cruda?.codigo));
    const sede = cruda?.sede === null || cruda?.sede === undefined || cruda.sede === '' ? null : sedes.find((s) => String(s.id) === String(cruda.sede));
    if (!producto) problemas.push({ nombre: 'codigo_inexistente', motivo: `el código ${cruda?.codigo} no está en el catálogo` });
    else if (sede === undefined) problemas.push({ nombre: 'sede_inexistente', motivo: `la sede ${cruda.sede} no es una sede del cliente` });
    else if (!Number.isInteger(cruda.cantidad) || cruda.cantidad < 1 || cruda.cantidad > CANTIDAD_MAXIMA) problemas.push({ nombre: 'cantidad_invalida', motivo: `la cantidad ${cruda.cantidad} de ${producto.nombre} debe ser un entero entre 1 y ${CANTIDAD_MAXIMA}; si no está clara, preguntarla` });
    else {
      const linea = { codigo: producto.codigo, cantidad: cruda.cantidad, sede: sede ? sede.id : sedes.length === 1 ? sedes[0].id : null };
      const previa = porClave.get(clave(linea));
      if (previa) previa.cantidad += linea.cantidad;
      else porClave.set(clave(linea), linea);
    }
  }
  return { lineas: [...porClave.values()], problemas };
}

function armarPedidos({ lineas, retiro, direccion, ficha, catalogo, sedes }) {
  const destino = necesitaDireccion({ ficha, cliente: { sedes }, retiro }) ? direccion ?? null : null;
  const porSede = new Map();
  for (const l of lineas) porSede.set(l.sede, [...(porSede.get(l.sede) ?? []), l]);
  const orden = [...sedes.map((s) => s.id), null];
  return [...porSede.keys()].sort((a, b) => orden.indexOf(a) - orden.indexOf(b)).map((sede) => {
    const propias = porSede.get(sede);
    const precios = propias.map((l) => catalogo.find((p) => p.codigo === l.codigo)?.precio);
    const envio = retiro ? 0 : ficha.envio.costo;
    const total = precios.every(Number.isFinite) ? precios.reduce((suma, precio, i) => suma + precio * propias[i].cantidad, envio ?? 0) : null;
    return { sede, retiro, direccion: destino, lineas: propias.map(({ codigo, cantidad }) => ({ codigo, cantidad })), total };
  });
}

function armarListado(pedidos, { ficha, catalogo, sedes }) {
  const en = ficha.idioma === 'en';
  return pedidos.map((pedido) => {
    const sede = sedes.find((s) => s.id === pedido.sede);
    const filas = pedido.lineas.map(({ codigo, cantidad }) => {
      const p = catalogo.find((x) => x.codigo === codigo);
      const unidad = p.unidad ?? ficha.unidad;
      return `${cantidad} ${cantidad === 1 ? unidad.singular : unidad.plural} · ${p.nombre} · ${p.presentacion}`;
    });
    const titulo = `${en ? 'Order' : 'Pedido'}${sede ? ` — ${sede.nombre} (${sede.direccion})` : ''}`;
    const costo = ficha.envio.costo;
    const envio = pedido.retiro ? (en ? 'Pickup at our location' : 'Retiro en el local')
      : `${en ? 'Shipping' : 'Envío'}: ${costo === null ? (en ? 'to be confirmed' : 'a confirmar') : costo === 0 ? (en ? 'free' : 'sin cargo') : formatearPlata(costo, ficha)}`;
    const pendiente = !pedido.retiro && costo === null ? (en ? ' (without shipping)' : ' (sin envío)') : '';
    const total = `Total: ${pedido.total === null ? (en ? 'to be confirmed' : 'a confirmar') : formatearPlata(pedido.total, ficha) + pendiente}`;
    const destino = pedido.direccion ? [`${en ? 'Ship to' : 'Entrega'}: ${pedido.direccion}`] : [];
    return [titulo, ...filas, ...destino, envio, total].join('\n');
  }).join('\n\n');
}

/** Total en texto de lo que está abierto, para que el agente pueda decirlo; null si falta algún precio o el envío. */
export function totalAbierto(estado, { ficha, catalogo, cliente }) {
  if (!estado.lineas.length || (!estado.retiro && ficha.envio.costo === null)) return null;
  const totales = armarPedidos({ lineas: estado.lineas, retiro: estado.retiro, ficha, catalogo, sedes: cliente.sedes ?? [] }).map((p) => p.total);
  return totales.every(Number.isFinite) ? totales.reduce((a, b) => a + b, 0) : null;
}

export function listadoDe(lineas, { ficha, catalogo, cliente, retiro, direccion }) {
  const sedes = cliente.sedes ?? [];
  return lineas.length ? armarListado(armarPedidos({ lineas, retiro, direccion, ficha, catalogo, sedes }), { ficha, catalogo, sedes }) : null;
}

export function aplicarTurno({ ficha, catalogo, cliente, estado, salida, mensaje, historial = [] }) {
  const previo = leerEstado(estado);
  const sedes = cliente.sedes ?? [];
  const texto = normalizar(mensaje);
  const eventos = [];
  const persona = (motivo) => eventos.push({ tipo: 'persona', motivo });
  if (salida.persona) persona(typeof salida.persona === 'string' ? salida.persona : 'el cliente pide o necesita una persona');

  const cancela = salida.cancela === true && esConfirmacionFirme(mensaje, ficha.idioma);
  if (cancela && previo.lineas.length) {
    eventos.push({ tipo: 'pedido_cancelado' });
    return { estado: { ...previo, lineas: [], pendientes: [], retiro: false, mostrado: false }, eventos, listado: null, problemas: [], bloqueo: null, creado: false, cancelado: true };
  }
  if (cancela && previo.pedidos.length) persona('pide cancelar un pedido ya confirmado');

  let { lineas, problemas } = validarLineas(salida.lineas, catalogo, sedes);
  const ultimos = previo.pedidos.at(-1)?.lineas.map((l) => `${l.codigo}|${l.cantidad}`) ?? [];
  const repiteConfirmado = salida.confirma && !previo.lineas.length && lineas.length > 0 && lineas.every((l) => ultimos.includes(`${l.codigo}|${l.cantidad}`));
  if (repiteConfirmado) lineas = [];
  // El modelo arrastra lo ya confirmado al pedido siguiente: sin este filtro se entrega y se cobra dos veces.
  if (ultimos.length && !REPITE.test(texto)) {
    lineas = lineas.filter((l) => !ultimos.includes(`${l.codigo}|${l.cantidad}`) || previo.lineas.some((p) => p.codigo === l.codigo) || nombrado(catalogo.find((p) => p.codigo === l.codigo), mensaje));
  }
  if (!salida.lineas.length && previo.lineas.length && salida.confirma === true) {
    // Quien confirma no cambia nada: vale el pedido que ya vio, lo devuelva o no el modelo.
    lineas = previo.lineas;
  } else if (!salida.lineas.length && previo.lineas.length && !QUITA.test(texto)) {
    problemas.push({ nombre: 'pedido_vaciado', motivo: 'lineas llegó vacío y el cliente no sacó nada: devolver el pedido completo' });
    lineas = previo.lineas;
  }
  let retiro = salida.retiro === true;
  if (retiro && !ficha.envio.retiro) {
    retiro = false;
    problemas.push({ nombre: 'retiro_no_disponible', motivo: 'la empresa no ofrece retiro' });
  }

  const pideDireccion = necesitaDireccion({ ficha, cliente, retiro });
  let { direccion } = previo;
  const nueva = typeof salida.direccion === 'string' ? salida.direccion.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  if (pideDireccion && nueva && !mismaDireccion(nueva, previo.direccion)) {
    const delCliente = [mensaje, ...historial.filter((h) => h?.de === 'cliente').map((h) => h.texto)];
    if (direccionEscrita(nueva, delCliente)) direccion = nueva;
    else problemas.push({ nombre: 'direccion_inventada', motivo: 'la dirección no la escribió el cliente: copiar en direccion solo la que él dio, o dejarla en null y pedírsela' });
  }

  const pendientes = salida.sinResolver;
  const cambio = firma(lineas) !== firma(previo.lineas) || retiro !== previo.retiro || !mismaDireccion(direccion, previo.direccion) || (previo.pendientes.length > 0 && !pendientes.length);
  const faltaSede = !retiro && sedes.length > 1 && lineas.some((l) => l.sede === null);
  const sinRegistro = ficha.requiereRegistro && !cliente.institucion;
  const bloqueos = [
    [!previo.mostrado, 'el cliente todavía no vio el listado'],
    [cambio, 'el pedido cambió en este mensaje'],
    [!esConfirmacionFirme(mensaje, ficha.idioma), 'el mensaje es una pregunta o pone una condición'],
    [sinRegistro, 'el cliente no está registrado'],
    [pendientes.length > 0 || problemas.length > 0, 'quedan cosas sin resolver'],
    [faltaSede, 'falta saber a qué sede va cada producto'],
    [pideDireccion && !direccion, 'falta la dirección de entrega']
  ].filter(([si]) => si).map(([, motivo]) => motivo);
  const creado = salida.confirma === true && lineas.length > 0 && !bloqueos.length;
  const bloqueo = salida.confirma === true && !creado ? bloqueos.join('; ') || null : null;
  if (salida.confirma && lineas.length && sinRegistro) persona('cliente sin registrar quiere confirmar un pedido');

  const pedidos = armarPedidos({ lineas, retiro, direccion, ficha, catalogo, sedes });
  const guardada = direccion ? { direccion } : {};
  if (creado) {
    eventos.push(...pedidos.map((pedido) => ({ tipo: 'pedido_creado', pedido })));
    return { estado: { ...previo, ...guardada, lineas: [], pendientes: [], retiro: false, mostrado: false, pedidos: [...previo.pedidos, ...pedidos] }, eventos, listado: null, problemas, bloqueo, creado, cancelado: false };
  }
  const mostrar = lineas.length > 0 && (!previo.mostrado || cambio || RESUMEN.test(texto));
  return {
    estado: { ...previo, ...guardada, lineas, pendientes, retiro, mostrado: lineas.length > 0 && (mostrar || previo.mostrado) },
    eventos, listado: mostrar ? armarListado(pedidos, { ficha, catalogo, sedes }) : null, problemas, bloqueo, creado, cancelado: false
  };
}
