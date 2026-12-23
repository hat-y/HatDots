import test from 'node:test';
import assert from 'node:assert/strict';
import { juzgar } from '../juez.mjs';
import { version } from './fixtures/stub.mjs';

const ejecucion = (v, texto, extra = {}) => ({ caso: 'C1', rep: 1, version: v, estado: 'paso', turnos: [{ cliente: 'hola', burbujas: [texto] }], ...extra });
const base = (llamar, extra = {}) => ({
  versiones: [version('alfa'), version('beta')], ejecuciones: [ejecucion(0, 'respuesta corta'), ejecucion(1, 'respuesta larga')], ficha: { pais: 'AR' }, modelos: ['juez/uno'], llamar, ...extra
});
const respuesta = (ganador) => ({ texto: JSON.stringify({ ganador, motivo: 'más clara' }), tokens: {}, costo: 0.01 });

test('pregunta dos veces con el orden cambiado, a ciegas, y cuenta solo si coinciden', async () => {
  const pedidos = [];
  const r = await juzgar(base(async (p) => {
    pedidos.push(p);
    const t = p.mensajes.at(-1).content;
    return respuesta(t.indexOf('respuesta corta') < t.indexOf('respuesta larga') ? '1' : '2');
  }));
  assert.equal(pedidos.length, 2);
  const [a, b] = pedidos.map((p) => p.mensajes.at(-1).content);
  assert.ok(a.indexOf('respuesta corta') < a.indexOf('respuesta larga'));
  assert.ok(b.indexOf('respuesta corta') > b.indexOf('respuesta larga'));
  assert.doesNotMatch(JSON.stringify(pedidos.map((p) => p.mensajes)), /alfa|beta|proveedor/);
  assert.ok(pedidos[0].esquema.properties.ganador && pedidos[0].esquema.properties.motivo);
  assert.equal(r.comparaciones[0].ganador, 0);
  assert.equal(r.comparaciones[0].motivo, 'más clara');
  assert.deepEqual(r.porVersion.map((v) => v.gana), [1, 0]);
  assert.equal(r.empates, 0);
});

test('si elige siempre la posición 1 es empate', async () => {
  const r = await juzgar(base(async () => respuesta('1')));
  assert.equal(r.comparaciones[0].ganador, null);
  assert.equal(r.empates, 1);
  assert.deepEqual(r.porVersion.map((v) => v.gana), [0, 0]);
});

test('varios jueces, aviso de mismo proveedor, falla informada y tope', async () => {
  const dos = await juzgar(base(async () => respuesta('empate'), { modelos: ['juez/uno', 'proveedor/juez'] }));
  assert.equal(dos.comparaciones.length, 2);
  assert.match(dos.avisos.join(' '), /proveedor\/juez/);
  assert.doesNotMatch(dos.avisos.join(' '), /juez\/uno/);
  const roto = await juzgar(base(async () => ({ texto: 'no es json', costo: 0 })));
  assert.equal(roto.fallas.length, 1);
  assert.equal(roto.empates, 0);
  const caro = await juzgar(base(async () => respuesta('empate'), { modelos: ['j/a', 'j/b'], alcanza: (gastado) => gastado < 0.01, paralelo: 1 }));
  assert.equal(caro.incompleto, true);
});

test('no compara ejecuciones caídas por infraestructura', async () => {
  const r = await juzgar(base(async () => assert.fail(), { ejecuciones: [ejecucion(0, 'x'), ejecucion(1, 'y', { estado: 'infra' })] }));
  assert.equal(r.comparaciones.length, 0);
});

test('compara solo contra la primera versión y en paralelo', async () => {
  let activas = 0;
  let maximo = 0;
  const llamar = async () => { activas += 1; maximo = Math.max(maximo, activas); await new Promise((r) => setTimeout(r, 5)); activas -= 1; return { texto: JSON.stringify({ ganador: 'empate', motivo: '' }), costo: 0 }; };
  const ejecuciones = [0, 1, 2].flatMap((version) => ['a', 'b'].map((caso) => ({ version, caso, rep: 1, estado: 'paso', turnos: [] })));
  const r = await juzgar({ versiones: ['x', 'y', 'z'].map((nombre) => ({ nombre, modelo: 'm/1' })), ejecuciones, ficha: {}, modelos: ['j/1'], llamar, paralelo: 4 });
  assert.equal(r.comparaciones.length, 4);
  assert.ok(r.comparaciones.every((c) => c.a === 0));
  assert.ok(maximo > 2, `hubo ${maximo} a la vez`);
});
