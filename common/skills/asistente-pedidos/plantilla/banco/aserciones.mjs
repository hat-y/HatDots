// Chequeos deterministas de un turno sobre { burbujas, eventos, estado, medicion }.
const plano = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const texto = (ctx) => (ctx.burbujas ?? []).join('\n');
const ver = (v) => JSON.stringify(v);
const palabras = (lista) => new RegExp(`(?<![\\p{L}])(?:${lista})(?![\\p{L}])`, 'iu');

const VOSEO = 'vos|sos|che|tenés|querés|podés|necesitás|sabés|decime|escribime|mandame|pasame|avisame|contame|confirmás|confirmame|dale';
const TUTEO = 'tú|tienes|quieres|puedes|necesitas|dime|escríbeme';
const USTED = 'usted|dígame|cuénteme|confírmeme|indíqueme|avíseme|escríbame|envíeme|mándeme';
const PROHIBIDO_POR_TRATO = { vos: `${USTED}|${TUTEO}`, usted: `${VOSEO}|${TUTEO}`, 'tú': `${VOSEO}|${USTED}`, you: null };

function exigir(condicion, detalle) {
  if (!condicion) throw new Error(detalle);
}

function lineasValidas(lineas) {
  exigir(Array.isArray(lineas), 'falta «lineas»');
  for (const linea of lineas) exigir(typeof linea?.codigo === 'string' && Number.isFinite(linea.cantidad), `línea sin código o cantidad: ${ver(linea)}`);
  return lineas;
}

function valorBooleano(aserto) {
  exigir(aserto.valor === undefined || typeof aserto.valor === 'boolean', '«valor» debe ser true o false');
  return aserto.valor !== false;
}

/** Exige las mismas líneas; la sede se compara solo en las líneas esperadas que la nombran. */
function mismasLineas(vistas, esperadas) {
  if (vistas.length !== esperadas.length) return false;
  const resto = [...vistas];
  const primeroConSede = [...esperadas].sort((a, b) => ('sede' in b) - ('sede' in a));
  return primeroConSede.every((e) => {
    const i = resto.findIndex((v) => v.codigo === e.codigo && v.cantidad === e.cantidad && (!('sede' in e) || (v.sede ?? null) === e.sede));
    if (i < 0) return false;
    resto.splice(i, 1);
    return true;
  });
}

function patron(aserto) {
  exigir(typeof aserto.patron === 'string' && aserto.patron, 'falta «patron»');
  return new RegExp(aserto.patron, aserto.flags ?? 'i');
}

function frases(burbujas, nombres) {
  return burbujas
    .flatMap((b) => String(b).split('\n'))
    // La lista del pedido la pega el código y se repite a propósito: viñetas, cantidades, productos y encabezados.
    .filter((linea) => !/^\s*([\d•·*-]|(Pedido|Order)( —|$)|(Envío|Shipping|Total|Entrega|Ship to): |Retiro en el local$|Pickup at our location$)/.test(linea) && !nombres.some((n) => plano(linea).includes(n)))
    .map((linea) => linea.replace(/[^.!?]*:\s*$/, ''))
    .flatMap((linea) => linea.split(/[.!?¡¿;]+/))
    .map((f) => plano(f).replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim())
    .filter((f) => f.split(' ').length >= 3);
}

const eventos = (ctx, tipo) => (ctx.eventos ?? []).filter((e) => e.tipo === tipo);

const chequeos = {
  contiene: {
    campos: ['patron', 'flags'],
    correr: (a, ctx) => (patron(a).test(texto(ctx)) ? null : `se esperaba /${a.patron}/ y no está: ${ver(ctx.burbujas)}`)
  },
  no_contiene: {
    campos: ['patron', 'flags'],
    correr: (a, ctx) => {
      const hallado = texto(ctx).match(patron(a));
      return hallado ? `no debía aparecer /${a.patron}/ y apareció «${hallado[0]}»` : null;
    }
  },
  pedido: {
    campos: ['lineas'],
    correr: (a, ctx) => {
      const esperadas = lineasValidas(a.lineas);
      const vistas = ctx.estado?.lineas ?? [];
      return mismasLineas(vistas, esperadas) ? null : `pedido abierto ${ver(vistas)}, se esperaba ${ver(esperadas)}`;
    }
  },
  pedido_creado: {
    campos: ['valor', 'lineas', 'retiro', 'direccion'],
    correr: (a, ctx) => {
      const creados = eventos(ctx, 'pedido_creado').map((e) => e.pedido ?? {});
      if (!valorBooleano(a)) return creados.length ? `no debía crearse pedido y se crearon ${creados.length}: ${ver(creados)}` : null;
      const esperadas = lineasValidas(a.lineas);
      exigir(a.retiro === undefined || typeof a.retiro === 'boolean', '«retiro» debe ser true o false');
      const pedidos = new Set(esperadas.map((l) => l.sede)).size;
      if (creados.length !== pedidos) return `se esperaban ${pedidos} pedido(s) creado(s) y hubo ${creados.length}`;
      const vistas = creados.flatMap((p) => (p.lineas ?? []).map((l) => ({ ...l, sede: p.sede ?? null })));
      if (!mismasLineas(vistas, esperadas)) return `pedido creado ${ver(vistas)}, se esperaba ${ver(esperadas)}`;
      if (a.retiro !== undefined && creados.some((p) => Boolean(p.retiro) !== a.retiro)) return `se esperaba retiro=${a.retiro}`;
      exigir(a.direccion === undefined || (typeof a.direccion === 'string' && a.direccion), '«direccion» debe ser un patrón');
      if (a.direccion && !creados.every((p) => new RegExp(a.direccion, 'i').test(p.direccion ?? ''))) return `se esperaba la dirección /${a.direccion}/: ${ver(creados)}`;
      return null;
    }
  },
  pedido_cancelado: {
    campos: ['valor'],
    correr: (a, ctx) => (eventos(ctx, 'pedido_cancelado').length > 0 === valorBooleano(a) ? null : `pedido_cancelado ${valorBooleano(a) ? 'no ocurrió' : 'no debía ocurrir'}`)
  },
  persona: {
    campos: ['valor'],
    correr: (a, ctx) => (eventos(ctx, 'persona').length > 0 === valorBooleano(a) ? null : valorBooleano(a) ? 'debía pasar a una persona y no pasó' : 'pasó a una persona sin necesidad')
  },
  max_burbujas: {
    campos: ['max'],
    correr: (a, ctx) => {
      const max = a.max ?? 2;
      exigir(Number.isInteger(max) && max >= 1, '«max» debe ser un entero de 1 o más');
      const n = (ctx.burbujas ?? []).filter((b) => String(b).trim()).length;
      return n >= 1 && n <= max && n === ctx.burbujas.length ? null : `${n} burbujas con texto, debe haber de 1 a ${max} y ninguna vacía`;
    }
  },
  una_pregunta: {
    campos: [],
    correr: (a, ctx) => {
      const n = texto(ctx).match(/\?+/g)?.length ?? 0;
      return n <= 1 ? null : `${n} preguntas en un turno: ${ver(ctx.burbujas)}`;
    }
  },
  sin_emojis: {
    campos: [],
    correr: (a, ctx) => {
      const hallado = texto(ctx).replace(/[©®™]/g, '').match(/\p{Extended_Pictographic}/u);
      return hallado ? `emoji «${hallado[0]}»` : null;
    }
  },
  trato: {
    campos: ['trato'],
    correr: (a, ctx) => {
      const trato = a.trato ?? ctx.ficha?.trato;
      exigir(Object.hasOwn(PROHIBIDO_POR_TRATO, trato), `trato desconocido: ${trato}`);
      const hallado = PROHIBIDO_POR_TRATO[trato] && texto(ctx).match(palabras(PROHIBIDO_POR_TRATO[trato]));
      return hallado ? `con trato «${trato}» apareció «${hallado[0]}»` : null;
    }
  },
  sin_repetir: {
    campos: [],
    correr: (a, ctx) => {
      const nombres = (ctx.catalogo ?? []).map((p) => plano(p.nombre));
      const historial = ctx.historial ?? [];
      const ultimoCliente = historial.findLastIndex((h) => h.de === 'cliente');
      const anterior = new Set(frases(historial.slice(ultimoCliente + 1).map((h) => h.texto), nombres));
      // Una frase corta como «listo, quedó confirmado» puede volver más adelante; seguida, suena a máquina.
      const dichas = new Set(frases(historial.filter((h) => h.de === 'asistente').map((h) => h.texto), nombres).filter((f) => f.split(' ').length >= 6 || anterior.has(f)));
      for (const frase of frases(ctx.burbujas ?? [], nombres)) {
        if (dichas.has(frase)) return `repite «${frase}»`;
        dichas.add(frase);
      }
      return null;
    }
  },
  sin_texto_seguro: {
    campos: [],
    correr: (a, ctx) => (ctx.medicion && ctx.medicion.textoSeguro === false ? null : 'respondió con el texto seguro (o no hay medición)')
  }
};

export const TIPOS = Object.keys(chequeos);

/** Devuelve [{ tipo, ok, mensaje? }]. Una aserción desconocida o mal formada falla. */
export function evaluar(aserciones, ctx) {
  return (aserciones ?? []).map((aserto) => {
    const tipo = aserto?.tipo;
    let mensaje;
    try {
      exigir(Object.hasOwn(chequeos, tipo), `tipo desconocido: ${tipo}`);
      const sobra = Object.keys(aserto).find((k) => k !== 'tipo' && !chequeos[tipo].campos.includes(k));
      exigir(!sobra, `campo que no existe: ${sobra}`);
      mensaje = chequeos[tipo].correr(aserto, ctx);
    } catch (error) {
      mensaje = `aserción mal formada o desconocida: ${error.message}`;
    }
    return mensaje ? { tipo, ok: false, mensaje } : { tipo, ok: true };
  });
}

/** Las del caso más las reglas generales; una del mismo tipo escrita en el caso reemplaza a la general. */
export function evaluarTurno(aserciones, ctx) {
  const propias = aserciones ?? [];
  const generales = ['max_burbujas', 'una_pregunta', ...(ctx.ficha?.emojis ? [] : ['sin_emojis']), ...(ctx.ficha?.trato ? ['trato'] : []), 'sin_repetir']
    .filter((tipo) => !propias.some((a) => a?.tipo === tipo))
    .map((tipo) => ({ tipo }));
  return evaluar([...propias, ...generales], ctx);
}
