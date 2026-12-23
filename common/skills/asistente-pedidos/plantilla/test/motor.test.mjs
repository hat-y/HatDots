import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarTurno, esConfirmacionFirme, formatearPlata, estadoInicial } from '../motor.mjs';
import { ficha, catalogo, unaSede, dosSedes, sinRegistro, linea, salida, abierto } from './base.mjs';

const aplicar = (extra) => aplicarTurno({ ficha, catalogo, cliente: unaSede, estado: null, mensaje: 'dale, confirmo', ...extra });
const confirmar = (extra = {}, mas = {}) => aplicar({ estado: abierto(), salida: salida({ lineas: [linea('AG500', 2, 's1')], confirma: true, ...mas }), ...extra });
const sinPedido = (r) => assert.deepEqual(r.eventos.filter((e) => e.tipo === 'pedido_creado'), []);

test('un pedido nuevo se anota y el código pega el listado con precios', () => {
  const r = aplicar({ mensaje: '2 aguas', salida: salida({ lineas: [linea('AG500', 2)] }) });
  assert.deepEqual(r.estado.lineas, [linea('AG500', 2, 's1')]);
  assert.equal(r.estado.mostrado, true);
  assert.match(r.listado, /2 unidades · Agua mineral · pack 12 x 500 ml/);
  assert.match(r.listado, /Envío: \$ 3\.500/);
  assert.match(r.listado, /Total: \$ 15\.500/);
  assert.deepEqual(r.eventos, []);
});

test('confirmar sobre el listado mostrado crea un pedido y lo cierra', () => {
  const r = confirmar();
  assert.deepEqual(r.eventos, [{ tipo: 'pedido_creado', pedido: { sede: 's1', retiro: false, direccion: null, lineas: [{ codigo: 'AG500', cantidad: 2 }], total: 15500 } }]);
  assert.deepEqual(r.estado.lineas, []);
  assert.equal(r.estado.pedidos.length, 1);
  assert.equal(r.listado, null);
});

test('una segunda confirmación no crea nada', () => {
  const primero = confirmar();
  for (const lineas of [[], [linea('AG500', 2, 's1')]]) {
    const r = aplicar({ estado: primero.estado, salida: salida({ lineas, confirma: true }) });
    sinPedido(r);
    assert.deepEqual(r.estado.lineas, []);
  }
});

test('sin listado mostrado no hay pedido', () => {
  const r = confirmar({ estado: abierto({ mostrado: false }) });
  sinPedido(r);
  assert.ok(r.bloqueo);
  assert.ok(r.listado);
});

test('con un cambio en el mismo turno no hay pedido y se vuelve a mostrar', () => {
  for (const mas of [{ lineas: [linea('AG500', 3, 's1')] }, { retiro: true }]) {
    const r = confirmar({}, mas);
    sinPedido(r);
    assert.ok(r.listado);
  }
});

test('pregunta o condición no confirman', () => {
  for (const mensaje of ['¿confirmo?', 'confirmo si llega mañana', 'dale pero más tarde']) {
    const r = confirmar({ mensaje });
    sinPedido(r);
    assert.equal(r.estado.lineas.length, 1);
  }
});

test('cliente sin registrar no crea pedido y avisa a una persona', () => {
  const estado = abierto({ lineas: [linea('AG500', 2)] });
  const r = confirmar({ cliente: sinRegistro, estado }, { lineas: [linea('AG500', 2)] });
  sinPedido(r);
  assert.equal(r.eventos[0].tipo, 'persona');
  const libre = confirmar({ ficha: { ...ficha, requiereRegistro: false }, cliente: sinRegistro, estado: { ...estado, direccion: 'Mitre 100' } }, { lineas: [linea('AG500', 2)] });
  assert.equal(libre.eventos[0].tipo, 'pedido_creado');
  assert.equal(libre.eventos[0].pedido.sede, null);
});

test('con algo pendiente no hay pedido, tampoco si el pendiente desaparece en este turno', () => {
  sinPedido(confirmar({}, { sinResolver: ['cerveza'] }));
  sinPedido(confirmar({ estado: abierto({ pendientes: ['cerveza'] }) }));
});

test('dos sedes generan dos pedidos; una línea sin sede bloquea', () => {
  const lineas = [linea('AG500', 2, 's1'), linea('COLA225', 1, 's2')];
  const r = confirmar({ cliente: dosSedes, estado: abierto({ lineas }) }, { lineas });
  assert.deepEqual(r.eventos.map((e) => [e.pedido.sede, e.pedido.total]), [['s1', 15500], ['s2', 17500]]);
  const falta = [linea('AG500', 2)];
  sinPedido(confirmar({ cliente: dosSedes, estado: abierto({ lineas: falta }) }, { lineas: falta }));
  const ver = aplicar({ cliente: dosSedes, mensaje: 'x', salida: salida({ lineas }) });
  assert.match(ver.listado, /Centro[\s\S]*Norte/);
});

test('retiro no cobra envío y sin precio no hay total', () => {
  const r = aplicar({ mensaje: 'paso a buscar', salida: salida({ lineas: [linea('FER', 1)], retiro: true }) });
  assert.match(r.listado, /Retiro/);
  assert.doesNotMatch(r.listado, /\$/);
  const c = aplicar({ estado: r.estado, salida: salida({ lineas: [linea('FER', 1, 's1')], retiro: true, confirma: true }) });
  assert.equal(c.eventos[0].pedido.total, null);
  const sin = aplicar({ ficha: { ...ficha, envio: { costo: 3500, retiro: false } }, mensaje: 'x', salida: salida({ lineas: [linea('AG500', 1)], retiro: true }) });
  assert.equal(sin.estado.retiro, false);
  assert.ok(sin.problemas.length);
});

test('código, sede y cantidad inválidos se rechazan y no entran', () => {
  for (const mala of [linea('NO', 1), linea('AG500', 1, 'zz'), linea('AG500', 0), linea('AG500', 1.5), linea('AG500', 10001)]) {
    const r = aplicar({ salida: salida({ lineas: [mala] }) });
    assert.equal(r.problemas.length, 1, JSON.stringify(mala));
    assert.deepEqual(r.estado.lineas, []);
  }
  assert.deepEqual(aplicar({ salida: salida({ lineas: [linea('AG500', 10000)] }) }).problemas, []);
});

test('vaciar el pedido sin que el cliente saque nada es un problema', () => {
  assert.equal(aplicar({ estado: abierto(), mensaje: 'dale', salida: salida() }).problemas[0].nombre, 'pedido_vaciado');
  assert.deepEqual(aplicar({ estado: abierto(), mensaje: 'sacá el agua', salida: salida() }).problemas, []);
});

test('cancelar vacía el pedido; una pregunta no cancela; un pedido ya creado lo ve una persona', () => {
  const r = aplicar({ estado: abierto(), mensaje: 'cancelá todo', salida: salida({ cancela: true }) });
  assert.deepEqual(r.eventos, [{ tipo: 'pedido_cancelado' }]);
  assert.deepEqual(r.estado.lineas, []);
  const p = aplicar({ estado: abierto(), mensaje: '¿puedo cancelar?', salida: salida({ cancela: true, lineas: [linea('AG500', 2, 's1')] }) });
  assert.deepEqual(p.eventos, []);
  assert.equal(p.estado.lineas.length, 1);
  const viejo = aplicar({ estado: confirmar().estado, mensaje: 'cancelá el pedido', salida: salida({ cancela: true }) });
  assert.equal(viejo.eventos[0].tipo, 'persona');
});

test('pedir el resumen vuelve a pegar el listado', () => {
  const r = aplicar({ estado: abierto(), mensaje: 'pasame el resumen', salida: salida({ lineas: [linea('AG500', 2, 's1')] }) });
  assert.ok(r.listado);
  assert.equal(aplicar({ estado: abierto(), mensaje: 'gracias', salida: salida({ lineas: [linea('AG500', 2, 's1')] }) }).listado, null);
});

test('la confirmación determinística en español e inglés', () => {
  for (const t of ['sí', 'si', 'si, confirmo', 'dale', 'confirmado', 'si está bien', '👍', 'no, así está bien, confirmo']) assert.equal(esConfirmacionFirme(t, 'es'), true, t);
  for (const t of ['¿sí?', 'si hay stock confirmo', 'confirmo pero cambiá algo', 'todavía no', 'no lo mandes', 'mañana te confirmo', 'solo si llega hoy', '👎']) assert.equal(esConfirmacionFirme(t, 'es'), false, t);
  for (const t of ['yes', 'confirmed, thanks', '👍', 'no changes, go ahead']) assert.equal(esConfirmacionFirme(t, 'en'), true, t);
  for (const t of ['yes?', 'ok if it arrives today', 'not yet', "don't send it", 'yes but later', "i'll confirm tomorrow"]) assert.equal(esConfirmacionFirme(t, 'en'), false, t);
});

test('la moneda se escribe según el país', () => {
  assert.equal(formatearPlata(1234567, { pais: 'AR' }), '$ 1.234.567');
  assert.equal(formatearPlata(1500.5, { pais: 'CO' }), '$ 1.500,50');
  assert.equal(formatearPlata(1234.5, { pais: 'US' }), '$1,234.50');
  assert.deepEqual(estadoInicial(), { lineas: [], pendientes: [], retiro: false, mostrado: false, pedidos: [] });
});
