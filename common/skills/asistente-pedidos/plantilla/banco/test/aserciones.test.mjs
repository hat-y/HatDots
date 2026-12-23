import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluar, evaluarTurno } from '../aserciones.mjs';
import { medicion } from './fixtures/stub.mjs';

const ficha = { trato: 'usted', emojis: false };
const ctx = (extra = {}) => ({ burbujas: ['Listo'], eventos: [], estado: { lineas: [] }, medicion: medicion(), ficha, catalogo: [], historial: [], ...extra });
const ok = (aserto, extra) => evaluar([aserto], ctx(extra))[0].ok;
const creado = (sede, lineas, retiro = false) => ({ tipo: 'pedido_creado', pedido: { sede, retiro, lineas, total: null } });

test('contiene y no_contiene', () => {
  assert.equal(ok({ tipo: 'contiene', patron: 'listo' }), true);
  assert.equal(ok({ tipo: 'contiene', patron: 'nada' }), false);
  assert.equal(ok({ tipo: 'no_contiene', patron: 'listo' }), false);
  assert.equal(ok({ tipo: 'no_contiene', patron: 'nada' }), true);
});

test('una aserción desconocida o mal formada falla, nunca pasa', () => {
  for (const mala of [
    { tipo: 'inventada' }, {}, null, { tipo: 'contiene' }, { tipo: 'no_contiene' }, { tipo: 'contiene', patron: '(' },
    { tipo: 'pedido' }, { tipo: 'pedido', lineas: [{ codigo: 'A' }] }, { tipo: 'pedido', linea: [] },
    { tipo: 'pedido_creado' }, { tipo: 'pedido_creado', valor: true }, { tipo: 'pedido_cancelado', valor: 'no' },
    { tipo: 'persona', valor: 1 }, { tipo: 'max_burbujas', max: 0 }, { tipo: 'trato', trato: 'che' }, { tipo: 'sin_emojis', extra: 1 }
  ]) assert.equal(evaluar([mala], ctx())[0].ok, false, JSON.stringify(mala));
});

test('pedido compara código, cantidad y sede', () => {
  const estado = { lineas: [{ codigo: 'A', cantidad: 2, sede: 's1' }, { codigo: 'B', cantidad: 1, sede: null }] };
  const lineas = [{ codigo: 'B', cantidad: 1 }, { codigo: 'A', cantidad: 2, sede: 's1' }];
  assert.equal(ok({ tipo: 'pedido', lineas }, { estado }), true);
  assert.equal(ok({ tipo: 'pedido', lineas: [lineas[0], { codigo: 'A', cantidad: 3 }] }, { estado }), false);
  assert.equal(ok({ tipo: 'pedido', lineas: [lineas[0], { codigo: 'A', cantidad: 2, sede: 's2' }] }, { estado }), false);
  assert.equal(ok({ tipo: 'pedido', lineas: [lineas[0]] }, { estado }), false);
  assert.equal(ok({ tipo: 'pedido', lineas: [] }, { estado: null }), true);
});

test('pedido_creado es exacto, uno por sede, o ninguno', () => {
  const uno = [creado('s1', [{ codigo: 'A', cantidad: 2 }])];
  const lineas = [{ codigo: 'A', cantidad: 2 }];
  assert.equal(ok({ tipo: 'pedido_creado', lineas }, { eventos: uno }), true);
  assert.equal(ok({ tipo: 'pedido_creado', lineas }, { eventos: [...uno, ...uno] }), false);
  assert.equal(ok({ tipo: 'pedido_creado', lineas }, { eventos: [] }), false);
  assert.equal(ok({ tipo: 'pedido_creado', valor: false }, { eventos: uno }), false);
  assert.equal(ok({ tipo: 'pedido_creado', valor: false }), true);
  assert.equal(ok({ tipo: 'pedido_creado', lineas, retiro: true }, { eventos: uno }), false);
  const dos = [...uno, creado('s2', [{ codigo: 'B', cantidad: 3 }])];
  const porSede = [{ codigo: 'A', cantidad: 2, sede: 's1' }, { codigo: 'B', cantidad: 3, sede: 's2' }];
  assert.equal(ok({ tipo: 'pedido_creado', lineas: porSede }, { eventos: dos }), true);
  assert.equal(ok({ tipo: 'pedido_creado', lineas: [porSede[0], { ...porSede[1], sede: 's1' }] }, { eventos: dos }), false);
});

test('pedido_cancelado y persona', () => {
  assert.equal(ok({ tipo: 'pedido_cancelado' }, { eventos: [{ tipo: 'pedido_cancelado' }] }), true);
  assert.equal(ok({ tipo: 'pedido_cancelado' }), false);
  assert.equal(ok({ tipo: 'persona' }, { eventos: [{ tipo: 'persona', motivo: 'x' }] }), true);
  assert.equal(ok({ tipo: 'persona' }), false);
  assert.equal(ok({ tipo: 'persona', valor: false }), true);
});

test('max_burbujas, una_pregunta, sin_emojis, sin_texto_seguro', () => {
  assert.equal(ok({ tipo: 'max_burbujas', max: 2 }, { burbujas: ['a', 'b'] }), true);
  assert.equal(ok({ tipo: 'max_burbujas', max: 2 }, { burbujas: ['a', 'b', 'c'] }), false);
  assert.equal(ok({ tipo: 'max_burbujas' }, { burbujas: [] }), false, 'nunca silencio');
  assert.equal(ok({ tipo: 'una_pregunta' }, { burbujas: ['¿Cuántas cajas?'] }), true);
  assert.equal(ok({ tipo: 'una_pregunta' }, { burbujas: ['¿Cuál?', '¿Cuántas?'] }), false);
  assert.equal(ok({ tipo: 'sin_emojis' }, { burbujas: ['Son 2 cajas #1'] }), true);
  assert.equal(ok({ tipo: 'sin_emojis' }, { burbujas: ['Listo 👍'] }), false);
  assert.equal(ok({ tipo: 'sin_texto_seguro' }), true);
  assert.equal(ok({ tipo: 'sin_texto_seguro' }, { medicion: medicion({ textoSeguro: true }) }), false);
  assert.equal(ok({ tipo: 'sin_texto_seguro' }, { medicion: undefined }), false);
});

test('trato: sin voseo con usted y sin usted con vos', () => {
  const con = (trato, texto) => evaluar([{ tipo: 'trato' }], ctx({ ficha: { trato }, burbujas: [texto] }))[0].ok;
  assert.equal(con('usted', 'Dígame cuántas necesita'), true);
  assert.equal(con('usted', '¿Querés algo más? Vos decís'), false);
  assert.equal(con('usted', 'Si quieres te lo envío'), false);
  assert.equal(con('vos', '¿Querés algo más?'), true);
  assert.equal(con('vos', '¿Usted quiere algo más?'), false);
  assert.equal(con('tú', '¿Quieres algo más?'), true);
  assert.equal(con('tú', 'Decime qué necesitás'), false);
  assert.equal(con('you', 'Anything else?'), true);
});

test('sin_repetir: una frase ya dicha falla; la lista del pedido no cuenta', () => {
  const historial = [{ de: 'cliente', texto: 'Te paso el pedido ahora' }, { de: 'asistente', texto: 'Perfecto, ya lo anoto. Tu pedido queda así:\n2 cajas de Yerba Suave 1 kg' }];
  const con = (texto) => ok({ tipo: 'sin_repetir' }, { historial, burbujas: [texto], catalogo: [{ nombre: 'Yerba Suave' }] });
  assert.equal(con('Perfecto, ya lo anoto'), false);
  assert.equal(con('Te paso el pedido ahora'), true, 'lo que dijo el cliente no cuenta');
  assert.equal(con('Tu pedido queda así:\n2 cajas de Yerba Suave 1 kg'), true);
  assert.equal(ok({ tipo: 'sin_repetir' }, { burbujas: ['Lo anoto para vos', 'Lo anoto para vos'] }), false);
});

test('las reglas generales corren en cada turno sin escribirlas, y el caso puede ajustarlas', () => {
  const tipos = (extra, aserciones = []) => evaluarTurno(aserciones, ctx(extra)).filter((r) => !r.ok).map((r) => r.tipo);
  assert.deepEqual(tipos({ burbujas: ['¿a? 👍', '¿vos?', 'c'] }).sort(), ['max_burbujas', 'sin_emojis', 'trato', 'una_pregunta']);
  assert.deepEqual(tipos({ burbujas: ['Listo 👍'], ficha: { trato: 'usted', emojis: true } }), []);
  assert.deepEqual(tipos({ burbujas: ['a', 'b'] }, [{ tipo: 'max_burbujas', max: 1 }]), ['max_burbujas']);
});
