import test from 'node:test';
import assert from 'node:assert/strict';
import { buscarCatalogo } from '../catalogo.mjs';
import { catalogo } from './base.mjs';

const grande = [
  ...catalogo,
  { codigo: 'LIMON', nombre: 'Jugo de limón', presentacion: 'botella 1 l', precio: 100 },
  ...Array.from({ length: 60 }, (_, i) => ({ codigo: `R${i}`, nombre: `Relleno ${i}`, presentacion: 'caja', precio: 1 }))
];
const codigos = (consulta) => buscarCatalogo(grande, consulta).map((p) => p.codigo);

test('un catálogo chico va entero', () => {
  assert.equal(buscarCatalogo(catalogo, { mensaje: 'nada' }).length, catalogo.length);
});

test('encuentra por acentos, plurales, alias y errores de tipeo', () => {
  assert.ok(codigos({ mensaje: 'quiero limones' }).includes('LIMON'));
  assert.ok(codigos({ mensaje: 'dos AGUAS' }).includes('AG500'));
  assert.ok(codigos({ mensaje: 'mandame coca' }).includes('COLA225'));
  assert.ok(codigos({ mensaje: 'un fernte' }).includes('FER'));
  assert.ok(codigos({ mensaje: 'gaseoza' }).includes('COLA225'));
});

test('suma lo dicho antes y el pedido abierto, con un tope', () => {
  const r = codigos({ mensaje: 'dos más', historial: [{ de: 'cliente', texto: 'tienen fernet?' }, { de: 'asistente', texto: 'sí, jugo de limón también' }], estado: { lineas: [{ codigo: 'AG15', cantidad: 1 }] } });
  assert.ok(r.includes('FER') && r.includes('AG15'));
  assert.ok(!r.includes('LIMON'), 'lo que dijo el asistente no busca');
  assert.ok(codigos({ mensaje: 'relleno caja' }).length <= 30);
});
