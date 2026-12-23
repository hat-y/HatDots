import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarFicha, validarCatalogo } from '../ficha.mjs';
import { ficha, catalogo } from './base.mjs';

const json = (nombre) => JSON.parse(readFileSync(new URL(`../${nombre}`, import.meta.url), 'utf8'));

test('la ficha, el catálogo y la versión de ejemplo son válidos', () => {
  assert.deepEqual(validarFicha(json('empresa.json')), []);
  assert.deepEqual(validarCatalogo(json('catalogo.json')), []);
  const v = json('version.json');
  assert.ok(v.limiteMs > 0 && v.limiteMs * 2 <= 15000, 'el peor caso son dos esperas completas');
  assert.equal(v.modelo, 'openai/gpt-6-luna');
  assert.notEqual(v.respaldo, v.modelo);
  assert.equal('razonamiento' in v, false);
});

test('cada error de la ficha nombra el campo', () => {
  const mala = { ...ficha, pais: 'BR', trato: 'che', emojis: 'no', envio: { costo: -1, retiro: 'si' }, unidad: {}, datos: { x: 3 }, noAtiende: [{ quien: '' }], temasDelEquipo: 'x', zonaHoraria: 'Luna/Base', nombre: '' };
  const errores = validarFicha(mala).join('\n');
  for (const campo of ['pais', 'trato', 'emojis', 'envio.costo', 'envio.retiro', 'unidad.singular', 'datos.x', 'noAtiende[0]', 'temasDelEquipo', 'zonaHoraria', 'nombre']) assert.ok(errores.includes(campo), `falta ${campo}: ${errores}`);
  assert.deepEqual(validarFicha(ficha), []);
});

test('el catálogo rechaza códigos repetidos, campos vacíos y precios negativos', () => {
  const errores = validarCatalogo([catalogo[0], catalogo[0], { codigo: 'Z', nombre: '', presentacion: 'x', precio: -2, alias: 'no' }]).join('\n');
  for (const campo of ['[1].codigo', '[2].nombre', '[2].precio', '[2].alias']) assert.ok(errores.includes(campo), errores);
  assert.ok(validarCatalogo([]).length);
});
