import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditar } from '../auditar-prompt.mjs';
import { armarPrompt } from '../prompt.mjs';
import { ficha } from './base.mjs';

const uno = (texto) => auditar([{ nombre: 'prompt', texto }]);
const de = (r, nombre) => r.hallazgos.filter((h) => h.nombre === nombre);

test('un prompt sano no da hallazgos y mide cada sección', () => {
  const r = uno('<voz>\nHablar corto.\n</voz>\n\n<pedido>\nLeer <catalogo> antes de contestar.\n</pedido>\n<catalogo>\nx\n</catalogo>');
  assert.deepEqual(r.hallazgos, []);
  assert.deepEqual(r.secciones.map((s) => s.seccion), ['voz', 'pedido', 'catalogo']);
  assert.equal(r.secciones[0].caracteres, 'Hablar corto.'.length);
});

test('marca lo que quedó fuera de toda sección', () => {
  const r = uno('<voz>\nCorto.\n</voz>\n\nUNIDADES RARAS: interpretarlas.\n\n<pedido>\nY.\n</pedido>');
  assert.equal(de(r, 'fuera_de_seccion').length, 1);
  assert.match(de(r, 'fuera_de_seccion')[0].motivo, /UNIDADES RARAS/);
  assert.deepEqual(de(uno('Un prompt entero sin secciones.'), 'fuera_de_seccion'), []);
});

test('marca la misma regla en dos lugares, también entre archivos', () => {
  const a = { nombre: 'prompt', texto: '<fechas>\nPedir la fecha de retiro solamente si el cliente no la dijo antes.\n</fechas>' };
  const b = { nombre: 'herramienta', texto: 'Pedir fecha de retiro solamente si cliente no la dijo.' };
  const r = auditar([a, b]);
  assert.equal(de(r, 'regla_repetida').length, 1);
  assert.match(de(r, 'regla_repetida')[0].motivo, /prompt <fechas>.*herramienta/);
});

test('marca líneas largas, secciones citadas que no existen y listas anunciadas que faltan', () => {
  const r = uno(`<voz>\n${'palabra '.repeat(60)}\nVer <respuesta_del_turno>.\nTenés estas herramientas:\n</voz>`);
  for (const n of ['linea_larga', 'seccion_inexistente', 'lista_vacia']) assert.equal(de(r, n).length, 1, n);
  assert.equal(de(uno('<voz>\nVer <otra_parte> y <otra_parte>.\n</voz>'), 'seccion_inexistente').length, 1);
  assert.deepEqual(uno('<voz>\nPasos:\n1. Uno.\n</voz>').hallazgos, []);
});

test('por consola lee archivos y no falla por encontrar algo', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'auditar-')), 'p.txt');
  writeFileSync(f, armarPrompt(ficha));
  const salida = execFileSync('node', [new URL('../auditar-prompt.mjs', import.meta.url).pathname, f], { encoding: 'utf8' });
  assert.match(salida, /p\.txt <voz>\s+\d+/);
  assert.match(salida, /total/);
});
