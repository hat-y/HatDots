import test from 'node:test';
import assert from 'node:assert/strict';
import { veredicto, resumir } from '../metricas.mjs';

const caso = { id: 'X', critico: true };
const paso = { caso: 'X', estado: 'paso', turnos: [] };
const fallo = (...tipos) => ({ caso: 'X', estado: 'fallo', turnos: [{ ms: 1, guards: [], eventos: [], fallas: tipos.map((tipo) => ({ tipo })) }] });
const estado = (...ejecuciones) => veredicto(caso, ejecuciones, 3).estado;

test('en un caso crítico, un error de pedido no se perdona y uno de estilo se tolera una vez de tres', () => {
  assert.equal(estado(paso, paso, paso), 'paso');
  assert.equal(estado(paso, paso, fallo('sin_repetir')), 'paso');
  assert.equal(estado(paso, paso, fallo('pedido')), 'fallo');
  assert.equal(estado(paso, paso, fallo('sin_repetir', 'pedido_creado')), 'fallo');
  assert.equal(estado(paso, fallo('trato'), fallo('sin_repetir')), 'fallo');
  assert.equal(veredicto(caso, [fallo('sin_repetir')], 1).estado, 'fallo');
});

test('una caída o una corrida corta no se vuelve aprobada', () => {
  assert.equal(estado(paso, paso, { caso: 'X', estado: 'infra', turnos: [] }), 'infra');
  assert.equal(estado(paso, paso), 'incompleto');
});

test('los detalles de estilo quedan contados aunque el caso pase', () => {
  const r = resumir('v', [caso], [paso, paso, fallo('sin_repetir')], 3);
  assert.deepEqual(r.estilo, { conDetalle: 1, total: 3, porTipo: { sin_repetir: 1 } });
  assert.equal(r.criticos.ok, 1);
});
