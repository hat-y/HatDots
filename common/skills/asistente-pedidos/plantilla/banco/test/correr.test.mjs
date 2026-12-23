import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { correr, main } from '../correr.mjs';
import { crearStub, llamarOk, caso, version, medicion } from './fixtures/stub.mjs';

const ficha = { pais: 'AR', idioma: 'es', trato: 'vos', emojis: false };
const base = (extra = {}) => ({ versiones: [version('a')], casos: [caso('C1')], reps: 1, ficha, catalogo: [], crearAsistente: crearStub(), llamar: llamarOk, ...extra });
const soloEn = (fallan) => crearStub(({ mensaje }) => (fallan() ? { burbujas: ['otra cosa'] } : {}));

test('un crítico pasa solo si pasan todas las repeticiones; el resto con 2 de 3', async () => {
  let n = 0;
  const crearAsistente = soloEn(() => ++n % 3 === 0);
  const normal = await correr(base({ reps: 3, crearAsistente }));
  assert.equal(normal.resumen[0].casos.C1.estado, 'paso');
  assert.equal(normal.paso, true);
  const critico = await correr(base({ reps: 3, crearAsistente, casos: [caso('C1', { critico: true })] }));
  assert.equal(critico.resumen[0].casos.C1.estado, 'fallo');
  assert.equal(critico.resumen[0].criticos.ok, 0);
  assert.equal(critico.paso, false);
});

test('A/B: mismos casos, versiones intercaladas y rotando cuál va primero', async () => {
  const orden = [];
  const crearAsistente = crearStub(({ version: v }) => { orden.push(v.nombre); return {}; });
  const r = await correr(base({ versiones: [version('a'), version('b')], casos: [caso('C1'), caso('C2')], crearAsistente }));
  assert.deepEqual(orden, ['a', 'b', 'b', 'a']);
  assert.equal(r.ejecuciones.length, 4);
  assert.equal(r.resumen.length, 2);
});

test('el estado y el historial los lleva el banco entre turnos', async () => {
  const vistos = [];
  const crearAsistente = crearStub(({ historial, estado }) => { vistos.push({ n: historial.length, estado }); return { estado: { lineas: [], paso: historial.length } }; });
  const dos = caso('C1', { turnos: [{ cliente: 'hola', aserciones: [] }, { cliente: 'chau', aserciones: [] }] });
  await correr(base({ casos: [dos], crearAsistente }));
  assert.deepEqual(vistos, [{ n: 0, estado: null }, { n: 2, estado: { lineas: [], paso: 0 } }]);
});

test('métricas: latencia, llamadas, costo, tokens, guards, respaldo y texto seguro', async () => {
  let n = 0;
  const crearAsistente = crearStub(() => {
    n += 1;
    return { eventos: n === 1 ? [{ tipo: 'pedido_creado', pedido: { sede: null, retiro: false, lineas: [], total: null } }] : [], medicion: medicion({ ms: n * 1000, costo: 0.002, guards: [{ nombre: 'precio', motivo: 'x' }], respaldo: n === 2 }) };
  });
  const casos = Array.from({ length: 10 }, (_, i) => caso(`C${i}`));
  const [m] = (await correr(base({ casos, crearAsistente }))).resumen;
  assert.deepEqual(m.latencia, { mediana: 5500, p90: 9000, cumpleMediana: false, cumpleP90: false });
  assert.equal(m.llamadasPorTurno, 1);
  assert.equal(+m.costo.toFixed(3), 0.02);
  assert.equal(+m.costoPorTurno.toFixed(3), 0.002);
  assert.equal(+m.costoPorPedido.toFixed(3), 0.02);
  assert.deepEqual(m.tokens, { entrada: 1000, salida: 200, cache: 500 });
  assert.equal(m.parteCacheada, 0.5);
  assert.deepEqual(m.guards, { precio: 10 });
  assert.equal(m.tasaRespaldo, 0.1);
  assert.equal(m.tasaTextoSeguro, 0);
});

test('una llamada caída se informa como infraestructura, no como respuesta mala, y la corrida queda incompleta', async () => {
  const llamar = async () => { throw new Error('timeout de red'); };
  const r = await correr(base({ llamar }));
  assert.equal(r.ejecuciones[0].estado, 'infra');
  assert.match(r.ejecuciones[0].turnos[0].infra, /timeout de red/);
  assert.deepEqual(r.ejecuciones[0].turnos[0].fallas, []);
  assert.equal(r.resumen[0].casos.C1.estado, 'infra');
  assert.equal(r.completa, false);
  assert.equal(r.paso, false);
});

test('al llegar al tope de costo se detiene, lo dice y no cuenta como aprobada', async () => {
  const casos = [caso('C1'), caso('C2'), caso('C3')];
  const r = await correr(base({ casos, tope: 0.0015 }));
  assert.equal(r.ejecuciones.length, 1);
  assert.equal(r.completa, false);
  assert.match(r.motivosIncompleta.join(' '), /tope/i);
  assert.equal(r.resumen[0].casos.C3.estado, 'incompleto');
  assert.equal(r.paso, false);
});

test('en paralelo corre lo mismo', async () => {
  const casos = [caso('C1'), caso('C2'), caso('C3')];
  const r = await correr(base({ casos, versiones: [version('a'), version('b')], paralelo: 4 }));
  assert.equal(r.ejecuciones.length, 6);
  assert.equal(r.paso, true);
});

test('contra una base: informa regresiones y no pasa', async () => {
  const antes = await correr(base({ reps: 3 }));
  let n = 0;
  const r = await correr(base({ reps: 3, versiones: [version('nueva')], crearAsistente: soloEn(() => ++n <= 2), base: antes }));
  assert.deepEqual(r.base.porVersion[0].regresiones.map((x) => x.caso), ['C1']);
  assert.equal(r.paso, false);
  const igual = await correr(base({ reps: 3, base: antes }));
  assert.deepEqual(igual.base.porVersion[0].regresiones, []);
  assert.equal(igual.paso, true);
});

function entorno() {
  const dir = mkdtempSync(path.join(tmpdir(), 'banco-'));
  const archivo = path.join(dir, 'a.json');
  writeFileSync(archivo, JSON.stringify(version('a')));
  const salida = [];
  const deps = {
    ficha, catalogo: [{ codigo: 'U', nombre: 'Unico', presentacion: 'u', precio: null }], casos: [caso('C1'), caso('C2', { group: 'otro' })],
    crearAsistente: crearStub(), llamar: llamarOk, resultados: path.join(dir, 'resultados'), registro: path.join(dir, 'aprendizajes.jsonl'), log: (t) => salida.push(t)
  };
  return { dir, archivo, deps, salida: () => salida.join('\n'), limpiar: () => rmSync(dir, { recursive: true, force: true }) };
}

test('CLI: guarda el resultado, lo anota en el registro y sale 0 solo si todo pasa', async () => {
  const e = entorno();
  try {
    assert.equal(await main(['--version', e.archivo, '--nota', 'prompt nuevo: menos preguntas'], e.deps), 0);
    const [archivo] = readdirSync(e.deps.resultados);
    const r = JSON.parse(readFileSync(path.join(e.deps.resultados, archivo), 'utf8'));
    assert.equal(r.nota, 'prompt nuevo: menos preguntas');
    assert.ok(r.versiones[0].hashes.prompt && r.versiones[0].hashes.ficha && r.versiones[0].hashes.casos);
    assert.equal(JSON.parse(readFileSync(e.deps.registro, 'utf8').trim()).id, r.id);
    const falla = { ...e.deps, crearAsistente: crearStub(() => ({ burbujas: ['otra'] })) };
    assert.equal(await main(['--version', e.archivo], falla), 1);
    assert.match(e.salida(), /FALLA C1[\s\S]*cliente[\s\S]*hola[\s\S]*otra/);
  } finally {
    e.limpiar();
  }
});

test('CLI: --grupo y --caso filtran; --seco no llama ni escribe; argumentos malos salen 2', async () => {
  const e = entorno();
  try {
    const prohibido = { ...e.deps, llamar: async () => assert.fail('no debía llamar'), crearAsistente: () => assert.fail('no debía armar') };
    assert.equal(await main(['--version', e.archivo, '--seco', '--grupo', 'otro'], prohibido), 0);
    assert.match(e.salida(), /C2/);
    assert.doesNotMatch(e.salida(), /C1/);
    assert.equal(existsSync(e.deps.resultados), false);
    assert.equal(existsSync(e.deps.registro), false);
    for (const args of [['--nada'], ['--reps', '0'], ['--tope', 'x'], Array(7).fill(['--version', e.archivo]).flat(), ['--version', 'no-existe.json']]) {
      assert.equal(await main(args, prohibido), 2, args.join(' '));
    }
    assert.equal(await main(['--version', e.archivo, '--caso', 'ZZZ'], prohibido), 2);
    assert.equal(await main(['--version', e.archivo, '--caso', 'C1'], e.deps), 0);
    assert.equal(JSON.parse(readFileSync(e.deps.registro, 'utf8').trim()).parcial, true);
  } finally {
    e.limpiar();
  }
});
