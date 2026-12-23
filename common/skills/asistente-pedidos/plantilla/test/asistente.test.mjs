import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAsistente } from '../asistente.mjs';
import { ficha, catalogo, version, unaSede, dosSedes, linea, salida, abierto, falso } from './base.mjs';

const correr = (llamar, turno = {}, cambios = {}) => crearAsistente({ ficha: { ...ficha, ...cambios }, catalogo, version, llamar })({ mensaje: 'quiero 2 aguas', historial: [], estado: null, cliente: unaSede, ...turno });
const buena = salida({ mensajes: ['Sumé las aguas. ¿Lo confirmás?'], lineas: [linea('AG500', 2)] });

test('camino normal: una sola llamada y la pregunta queda después del listado', async () => {
  const { llamar, llamadas } = falso(buena);
  const r = await correr(llamar);
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].modelo, 'principal/x');
  assert.equal(llamadas[0].limiteMs, 9000);
  assert.equal(llamadas[0].razonamiento, undefined);
  assert.deepEqual(llamadas[0].mensajes.map((m) => m.role), ['system', 'user']);
  assert.ok(llamadas[0].esquema.properties.lineas);
  assert.equal(r.burbujas.length, 2);
  assert.equal(r.burbujas[0], 'Sumé las aguas.');
  assert.match(r.burbujas[1], /2 unidades[\s\S]*\n¿Lo confirmás\?$/);
  const { ms, ...m } = r.medicion;
  assert.ok(ms >= 0);
  assert.deepEqual(m, { llamadas: 1, tokens: { entrada: 100, salida: 20, cache: 50 }, costo: 0.001, modelo: 'principal/x', guards: [], respaldo: false, textoSeguro: false });
});

test('si la llamada vence, responde el respaldo', async () => {
  const { llamar, llamadas } = falso(new Error('timeout'), buena);
  const r = await correr(llamar);
  assert.deepEqual(llamadas.map((l) => l.modelo), ['principal/x', 'respaldo/y']);
  assert.equal(r.medicion.respaldo, true);
  assert.equal(r.medicion.textoSeguro, false);
  assert.equal(r.medicion.guards[0].nombre, 'llamada');
  assert.equal(r.estado.lineas.length, 1);
});

test('un guard reintenta una vez con el respaldo y el motivo', async () => {
  const { llamar, llamadas } = falso(salida({ mensajes: ['Anotado 👍'], lineas: [linea('AG500', 2)] }), buena);
  const r = await correr(llamar);
  assert.equal(llamadas.length, 2);
  assert.match(llamadas[1].mensajes.at(-1).content, /<correccion>[\s\S]*emojis/i);
  assert.equal(r.medicion.guards[0].nombre, 'conEmojis');
  assert.equal(r.medicion.llamadas, 2);
  assert.equal(r.medicion.costo, 0.002);
});

test('si fallan las dos, texto seguro con el pedido actual y sin burbujas vacías', async () => {
  for (const malo of [new Error('caído'), 'no es json', salida({ mensajes: [''] })]) {
    const { llamar, llamadas } = falso(malo);
    const r = await correr(llamar, { estado: abierto(), mensaje: 'y sumá una cola' });
    assert.equal(llamadas.length, 2);
    assert.equal(r.medicion.textoSeguro, true);
    assert.ok(r.burbujas.length >= 2 && r.burbujas.every((b) => b.trim()));
    assert.match(r.burbujas.join('\n'), /2 unidades · Agua mineral/);
    assert.match(r.burbujas.at(-1), /\?$/);
    assert.deepEqual(r.estado.lineas, abierto().lineas);
    assert.equal(r.estado.mostrado, false);
    assert.deepEqual(r.eventos, []);
  }
});

test('el texto seguro usa la voz del país, no se repite y avisa a una persona si el cliente queda trabado', async () => {
  const { llamar } = falso(new Error('caído'));
  const usted = await correr(llamar, {}, { pais: 'CO', trato: 'usted' });
  assert.doesNotMatch(usted.burbujas.join(' '), /\b(vos|tenés|decís)\b/);
  const en = await correr(llamar, {}, { pais: 'US', idioma: 'en', trato: 'you' });
  assert.match(en.burbujas.join(' '), /you/);
  const uno = await correr(llamar);
  assert.deepEqual(uno.eventos, []);
  const dos = await correr(llamar, { estado: uno.estado, historial: uno.burbujas.map((texto) => ({ de: 'asistente', texto })) });
  assert.notEqual(dos.burbujas.join(), uno.burbujas.join());
  assert.equal(dos.eventos[0].tipo, 'persona');
  const confirma = await correr(llamar, { mensaje: 'confirmo', estado: abierto() });
  assert.equal(confirma.eventos[0].tipo, 'persona');
});

test('nunca lanza: entradas rotas también responden', async () => {
  const { llamar, llamadas } = falso(buena);
  const vacio = await correr(llamar, { mensaje: '   ' });
  assert.equal(llamadas.length, 0);
  assert.ok(vacio.burbujas[0]);
  const roto = await correr(llamar, { historial: null, estado: 'x', cliente: undefined });
  assert.ok(roto.burbujas.length);
});

test('el pedido se crea en dos turnos y con dos sedes son dos pedidos', async () => {
  const lineas = [linea('AG500', 2, 's1'), linea('COLA225', 1, 's2')];
  const { llamar } = falso(salida({ lineas }), salida({ mensajes: ['Gracias, quedó confirmado.'], lineas, confirma: true }));
  const turno = crearAsistente({ ficha, catalogo, version, llamar });
  const a = await turno({ mensaje: '2 aguas al centro y una cola al norte', historial: [], estado: null, cliente: dosSedes });
  const b = await turno({ mensaje: 'confirmo', historial: [], estado: a.estado, cliente: dosSedes });
  assert.deepEqual(b.eventos.map((e) => e.pedido.sede), ['s1', 's2']);
  assert.deepEqual(b.burbujas, ['Gracias, quedó confirmado.']);
});

test('version.prompt cambia el prompt de sistema', async () => {
  const { llamar, llamadas } = falso(buena);
  await crearAsistente({ ficha, catalogo, version: { ...version, prompt: 'test/otro-prompt.mjs' }, llamar })({ mensaje: 'x', historial: [], estado: null, cliente: unaSede });
  assert.equal(llamadas[0].mensajes[0].content, 'OTRO Bebidas Prueba');
});

test('una ficha inválida se avisa al crear el asistente', () => {
  assert.throws(() => crearAsistente({ ficha: { ...ficha, pais: 'BR' }, catalogo, version, llamar: async () => {} }), /pais/);
});

test('un producto que ya no está en el catálogo se cae del pedido sin romper el turno', async () => {
  const { llamar } = falso(new Error('caído'));
  const r = await correr(llamar, { estado: abierto({ lineas: [linea('VIEJO', 1, 's1'), linea('AG500', 2, 's1')] }), cliente: { ...unaSede, sedes: [null, ...unaSede.sedes] } });
  assert.deepEqual(r.estado.lineas, [linea('AG500', 2, 's1')]);
  assert.match(r.burbujas.join('\n'), /2 unidades/);
});
