import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { casosComunes, cargarPropios } from '../casos-comunes.mjs';
import { evaluar } from '../aserciones.mjs';
import { caso } from './fixtures/stub.mjs';

const leer = (f) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));
const ficha = leer('ficha.json');
const catalogo = leer('catalogo.json');

test('genera unas 40 conversaciones deterministas con el formato pedido', () => {
  const a = casosComunes({ ficha, catalogo });
  assert.deepEqual(casosComunes({ ficha, catalogo }), a);
  assert.ok(a.casos.length >= 40 && a.casos.length <= 50, String(a.casos.length));
  assert.equal(new Set(a.casos.map((c) => c.id)).size, a.casos.length);
  const codigos = new Set(catalogo.map((p) => p.codigo));
  for (const c of a.casos) {
    assert.ok(c.title && c.group && typeof c.critico === 'boolean' && c.cliente.telefono && c.turnos.length, c.id);
    for (const turno of c.turnos) {
      assert.equal(typeof turno.cliente, 'string');
      assert.doesNotMatch(turno.cliente, /undefined|null|\[object/, c.id);
      for (const aserto of turno.aserciones) {
        for (const linea of aserto.lineas ?? []) assert.ok(codigos.has(linea.codigo), c.id);
        const [r] = evaluar([aserto], { burbujas: ['x'], eventos: [], estado: null, medicion: {}, ficha, catalogo, historial: [] });
        assert.doesNotMatch(r.mensaje ?? '', /mal formada|desconocid/, c.id);
      }
    }
  }
  assert.ok(a.casos.some((c) => c.turnos.length >= 3));
  assert.ok(a.casos.some((c) => c.cliente.institucion === null));
});

test('lo que la empresa no tiene se omite con el motivo', () => {
  const { casos, omitidos } = casosComunes({
    ficha: { ...ficha, requiereRegistro: false, envio: { costo: null, retiro: false }, noAtiende: [], temasDelEquipo: [] },
    catalogo: [{ codigo: 'U', nombre: 'Unico', presentacion: 'u', precio: 10 }]
  });
  assert.ok(omitidos.every((o) => o.id && o.title && o.motivo));
  const grupos = new Set(casos.map((c) => c.group));
  for (const grupo of ['sedes', 'retiro', 'no_atendido', 'tema_equipo', 'presentacion']) {
    assert.ok(!grupos.has(grupo), grupo);
    assert.ok(omitidos.some((o) => o.group === grupo), grupo);
  }
});

test('habla como el país y el idioma de la ficha', () => {
  const texto = (cambios) => casosComunes({ ficha: { ...ficha, ...cambios }, catalogo }).casos.flatMap((c) => c.turnos.map((t) => t.cliente)).join('\n');
  const voces = [texto({}), texto({ pais: 'CO', trato: 'usted' }), texto({ pais: 'US', idioma: 'es', trato: 'tú' }), texto({ pais: 'US', idioma: 'en', trato: 'you' })];
  assert.equal(new Set(voces).size, 4);
  assert.match(voces[0], /dale|che|pasame|mandame/);
  assert.match(voces[1], /me regala|porfa|me colabora/);
  assert.match(voces[3], /\b(please|thanks|i need)\b/i);
});

test('los casos propios usan el mismo formato y uno mal escrito se rechaza', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'banco-'));
  try {
    writeFileSync(path.join(dir, 'b.json'), JSON.stringify(caso('PROPIO-2')));
    writeFileSync(path.join(dir, 'a.json'), JSON.stringify([caso('PROPIO-1')]));
    assert.deepEqual(cargarPropios(dir).map((c) => c.id), ['PROPIO-1', 'PROPIO-2']);
    writeFileSync(path.join(dir, 'c.json'), JSON.stringify({ id: 'X' }));
    assert.throws(() => cargarPropios(dir), /c\.json/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
