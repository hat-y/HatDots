import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { anotar, main } from '../registro.mjs';
import { correr } from '../correr.mjs';
import { crearStub, llamarOk, caso, version } from './fixtures/stub.mjs';

const corrida = (extra = {}) => correr({ versiones: [version('a')], casos: [caso('C1', { critico: true })], reps: 1, ficha: {}, catalogo: [], crearAsistente: crearStub(), llamar: llamarOk, nota: 'menos texto', ...extra });
const malo = crearStub(() => ({ burbujas: ['otra'] }));

async function conArchivo(fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'banco-'));
  const archivo = path.join(dir, 'aprendizajes.jsonl');
  const salida = [];
  const run = (...args) => main(args, { archivo, log: (t) => salida.push(t) });
  try {
    await fn({ archivo, run, salida: () => salida.splice(0).join('\n') });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('decidir publicar se anota y ver lo lista, también lo que no funcionó', () => conArchivo(async ({ archivo, run, salida }) => {
  const buena = { ...(await corrida()), id: 'r1' };
  const mala = { ...(await corrida({ crearAsistente: malo })), id: 'r2' };
  anotar(buena, archivo);
  anotar(mala, archivo);
  assert.equal(await run('decidir', 'r1', 'publicar', 'pasa todo'), 0);
  assert.equal(await run('decidir', 'r2', 'descartar', 'rompe el pedido'), 0);
  salida();
  assert.equal(await run('ver'), 0);
  const texto = salida();
  for (const parte of ['r1', 'publicar', 'pasa todo', 'r2', 'descartar', 'rompe el pedido', 'menos texto', 'C1']) assert.ok(texto.includes(parte), parte);
}));

test('se niega a publicar: incompleta, críticos fallados o peor que la base o que A', () => conArchivo(async ({ archivo, run, salida }) => {
  const antes = await corrida();
  const casos = {
    incompleta: await corrida({ tope: 0.0000001, casos: [caso('C1'), caso('C2')] }),
    critico: await corrida({ crearAsistente: malo }),
    base: await corrida({ crearAsistente: malo, casos: [caso('C1')], base: antes }),
    peorQueA: await corrida({ versiones: [version('a'), version('b')], casos: [caso('C1')], crearAsistente: crearStub(({ version: v }) => (v.nombre === 'b' ? { burbujas: ['otra'] } : {})) }),
    parcial: { ...(await corrida()), parcial: true }
  };
  const motivo = { incompleta: /incompleta/, critico: /críticos/, base: /peor/, peorQueA: /peor/, parcial: /parcial/ };
  for (const [id, resultado] of Object.entries(casos)) {
    anotar({ ...resultado, id }, archivo);
    const previo = readFileSync(archivo, 'utf8');
    assert.equal(await run('decidir', id, 'publicar', 'igual quiero'), 1, id);
    assert.match(salida(), motivo[id], id);
    assert.equal(readFileSync(archivo, 'utf8'), previo, id);
  }
  assert.equal(await run('decidir', 'peorQueA', 'publicar', 'me quedo con A', '--version', 'a'), 0);
}));

test('pedidos mal formados no cambian el archivo', () => conArchivo(async ({ archivo, run }) => {
  anotar({ ...(await corrida()), id: 'r1' }, archivo);
  const previo = readFileSync(archivo, 'utf8');
  for (const args of [['decidir', 'zz', 'seguir', 'x'], ['decidir', 'r1', 'quizas', 'x'], ['decidir', 'r1', 'seguir'], ['otra']]) assert.equal(await run(...args), 2, args.join(' '));
  assert.equal(readFileSync(archivo, 'utf8'), previo);
}));
