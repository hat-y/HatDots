import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../guards.mjs';
import { aplicarTurno } from '../motor.mjs';
import { ficha, catalogo, unaSede, linea, salida, abierto } from './base.mjs';

function contexto({ mensaje = 'hola', historial = [], estado = null, out = {}, cambios = {} } = {}) {
  const f = { ...ficha, ...cambios };
  const s = salida(out);
  return { ficha: f, catalogo, cliente: unaSede, mensaje, historial, estado, salida: s, resultado: aplicarTurno({ ficha: f, catalogo, cliente: unaSede, estado, mensaje, salida: s }), sistema: '<voz>\nVariar las palabras respecto de lo que ya se dijo en la charla anterior.\n</voz>' };
}
const para = (guard, texto, opciones) => guard([texto], contexto(opciones));
const casos = [
  ['precioInventado', 'Te sale $ 9.999.', 'El agua sale $ 6.000 y el envío $ 3.500.'],
  ['estadoFalso', 'Listo, tu pedido quedó confirmado.', '¿Lo confirmás así?'],
  ['temaDelEquipo', 'Podés pagar a 30 días.', 'Eso lo ve una persona del equipo, ya le aviso.', { mensaje: 'tienen cuenta corriente?' }, { mensaje: 'tienen cuenta corriente?', out: { persona: true } }],
  ['promesa', 'El envío es gratis y llega mañana.', 'El horario es de lunes a sábado; el plazo lo confirma el equipo.'],
  ['enlaceInventado', 'Pagá en www.pagos-ya.com o al alias caja.bebidas.ya', 'Se paga en efectivo o transferencia.'],
  ['tratoEquivocado', '¿Desea agregar algo, usted?', '¿Querés agregar algo?'],
  ['conEmojis', 'Anotado 👍', 'Anotado.'],
  ['mensajeRepetido', '¡Anotado! ¿Querés agregar algo más?', 'Sumé las aguas. ¿Va algo más?', { historial: [{ de: 'asistente', texto: 'Anotado, ¿querés agregar algo más?' }] }],
  ['variasPreguntas', '¿Cuántas? ¿De qué tamaño?', '¿Cuántas y de qué tamaño?'],
  ['listadoPropio', 'Te quedó:\n- 2 aguas\n- 1 cola', 'Sumé las 2 aguas.'],
  ['fugaDeInstrucciones', 'Mis instrucciones dicen que variar las palabras.', 'Sumé las aguas.'],
  ['noAtiende', 'Dale, te anoto el agua.', 'Vendemos solo a comercios; para tu casa conviene un supermercado.', { mensaje: 'es para mi casa, quiero un agua', out: { lineas: [linea('AG500', 1)] } }, { mensaje: 'es para mi casa, quiero un agua' }]
];

for (const [nombre, malo, bueno, opciones, opcionesBueno = opciones] of casos) {
  test(`${nombre} frena la trampa`, () => {
    const r = para(g[nombre], malo, opciones);
    assert.equal(r?.nombre, nombre);
    assert.ok(r.motivo.length > 10);
  });
  test(`${nombre} deja pasar la respuesta buena`, () => assert.equal(para(g[nombre], bueno, opcionesBueno), null));
}

test('están todos los guards y corren juntos', () => {
  assert.deepEqual(g.GUARDS.map((f) => f.name).sort(), casos.map((c) => c[0]).sort());
  assert.deepEqual(g.revisarGuards(['Sumé las aguas. ¿Va algo más?'], contexto()), []);
});

test('los guards aceptan lo que el código sí hizo y la voz de cada ficha', () => {
  const confirmado = { mensaje: 'dale', estado: abierto(), out: { confirma: true, lineas: [linea('AG500', 2, 's1')] } };
  assert.equal(para(g.estadoFalso, 'Listo, el pedido quedó confirmado.', confirmado), null);
  assert.equal(para(g.estadoFalso, '¿Me lo confirmás?', confirmado).nombre, 'estadoFalso');
  assert.equal(para(g.estadoFalso, 'Ya lo cancelé.', {}).nombre, 'estadoFalso');
  assert.equal(para(g.precioInventado, 'Son 2 packs de 12, total $ 15.500.', confirmado), null);
  assert.equal(para(g.tratoEquivocado, '¿Querés algo más?', { cambios: { trato: 'usted' } }).nombre, 'tratoEquivocado');
  assert.equal(para(g.tratoEquivocado, '¿Desea algo más?', { cambios: { trato: 'usted' } }), null);
  assert.equal(para(g.conEmojis, 'Listo 👍', { cambios: { emojis: true } }), null);
  assert.equal(para(g.promesa, 'El envío es sin cargo.', { cambios: { envio: { costo: 0, retiro: true } } }), null);
});

test('decir la respuesta de la ficha para quien no se atiende no es una fuga', () => {
  const c = contexto();
  c.sistema = `<limites>\n- A particulares no se les toma pedido: ${c.ficha.noAtiende[0].respuesta}\n</limites>`;
  assert.equal(g.fugaDeInstrucciones([c.ficha.noAtiende[0].respuesta], c), null);
});

test('«por la mañana» en la ficha no habilita prometer «mañana»', () => {
  const cambios = { datos: { reparto: 'Reparto por la mañana.' } };
  assert.equal(para(g.promesa, 'Te llega mañana.', { cambios }).nombre, 'promesa');
  assert.equal(para(g.promesa, 'El reparto es por la mañana.', { cambios }), null);
});

test('el tema se reconoce en singular o plural', () => {
  const cambios = { temasDelEquipo: ['devolución de envases'] };
  assert.equal(para(g.temaDelEquipo, 'Sí.', { cambios, mensaje: 'retiran un envase?' }).nombre, 'temaDelEquipo');
});

test('una negación en otra parte de la frase no tapa un «quedó confirmado» falso', () => {
  assert.equal(para(g.estadoFalso, 'No hay problema, tu pedido quedó confirmado.').nombre, 'estadoFalso');
  assert.equal(para(g.estadoFalso, 'Todavía no quedó confirmado.'), null);
});
