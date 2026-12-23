import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { generarInforme, main } from '../informe.mjs';
import { correr } from '../correr.mjs';
import { crearStub, llamarOk, caso, version } from './fixtures/stub.mjs';

const veneno = '<img src=x onerror=alert(1)></script>"\'&';
const resultado = () => correr({
  versiones: [version(`a ${veneno}`), version('b')], reps: 1, ficha: { trato: 'vos' }, catalogo: [], llamar: llamarOk, nota: veneno,
  casos: [caso('C1', { title: veneno, turnos: [{ cliente: veneno, aserciones: [{ tipo: 'contiene', patron: 'ausente' }] }] })],
  crearAsistente: crearStub(() => ({ burbujas: [veneno] })),
  juez: { modelos: ['j/uno'], llamar: async () => ({ texto: JSON.stringify({ ganador: 'empate', motivo: veneno }), costo: 0 }) }
});

test('un HTML autocontenido, con todo el texto escapado', async () => {
  const html = generarInforme(await resultado());
  assert.doesNotMatch(html, /<img/);
  assert.equal(html.match(/<\/script>/g).length, 1);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /(src|href)="(https?:)?\/\/|@import|url\(\s*["']?http/);
  assert.match(html, /<html lang="es">[\s\S]*name="viewport"/);
});

test('veredicto primero, comparación, casos lado a lado, filtros y modo a ciegas', async () => {
  const html = generarInforme(await resultado());
  const orden = ['id="veredicto"', 'id="comparacion"', 'id="costos"', 'id="casos"'].map((m) => html.indexOf(m));
  assert.ok(orden.every((n, i) => n > 0 && (!i || n > orden[i - 1])), String(orden));
  for (const marca of ['solo-diferencias', 'solo-fallas', 'a-ciegas', 'localStorage', 'exportar', 'data-voto="empate"', 'contiene']) assert.ok(html.includes(marca), marca);
});

test('CLI: escribe junto al resultado y con --abrir imprime solo la ruta', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'banco-'));
  try {
    const archivo = path.join(dir, 'corrida.json');
    writeFileSync(archivo, JSON.stringify(await resultado()));
    const salida = [];
    assert.equal(await main([archivo, '--abrir'], { log: (t) => salida.push(t) }), 0);
    assert.deepEqual(salida, [path.join(dir, 'corrida.html')]);
    assert.match(readFileSync(salida[0], 'utf8'), /^<!doctype html>/);
    assert.equal(await main([path.join(dir, 'no.json')], { log: () => {} }), 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
