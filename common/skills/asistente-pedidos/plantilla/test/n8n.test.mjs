import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { workflow } from '../n8n/workflow.mjs';
import { revisarLienzo } from '../n8n/revisar-lienzo.mjs';

const AsyncFunction = (async () => {}).constructor;
const nodo = (nombre) => workflow.nodes.find((n) => n.name === nombre);
const correr = (nombre, entrada, otros = {}) => new AsyncFunction('$input', '$', nodo(nombre).parameters.jsCode)(
  { first: () => ({ json: entrada }) },
  (n) => ({ first: () => ({ json: otros[n] }) })
).then((items) => items[0].json);

const cliente = { nombre: 'Ana', telefono: '1', institucion: 'Kiosco', sedes: [{ id: 's1', nombre: 'Centro', direccion: 'Mitre 100' }] };
const respuesta = (salida) => ({ choices: [{ message: { content: JSON.stringify(salida) } }], usage: { prompt_tokens: 10, completion_tokens: 2, cost: 0.001 } });
const catalogo = JSON.parse(readFileSync(new URL('../catalogo.json', import.meta.url), 'utf8'));
const buena = { mensajes: ['Anotado. ¿Lo confirmás?'], lineas: [{ codigo: catalogo[0].codigo, cantidad: 2, sede: null }], sinResolver: [], confirma: false, cancela: false, retiro: false, persona: false };

test('el lienzo no tiene problemas y el JSON generado está al día', () => {
  assert.deepEqual(revisarLienzo(workflow), []);
  assert.deepEqual(JSON.parse(readFileSync(new URL('../n8n/workflow.json', import.meta.url), 'utf8')), workflow);
});

test('webhook con Header Auth, sin secretos, y siete secciones', () => {
  const webhook = workflow.nodes.find((n) => n.type === 'n8n-nodes-base.webhook');
  assert.equal(webhook.parameters.authentication, 'headerAuth');
  assert.ok(webhook.credentials.httpHeaderAuth);
  const titulos = workflow.nodes.filter((n) => n.type === 'n8n-nodes-base.stickyNote').map((n) => n.parameters.content.split('\n')[0]);
  assert.deepEqual(titulos, ['## 1. Entrada', '## 2. Audios y fotos', '## 3. Preparar', '## 4. Agente', '## 5. Revisar', '## 6. Reintento', '## 7. Respuesta']);
  for (const n of workflow.nodes.filter((x) => x.parameters.jsCode)) assert.doesNotMatch(n.parameters.jsCode, /^\s*(import|export)\s/m, n.name);
});

const preparado = () => correr('Validar y buscar en el catálogo', { body: { mensaje: 'quiero 2', historial: [], estado: null, cliente } });

test('los nodos de código ejecutan el camino normal', async () => {
  const p = await preparado();
  assert.equal(p.pedido.response_format.type, 'json_schema');
  assert.equal(p.pedido.messages.length, 2);
  const r = await correr('Aplicar pedido y revisar respuesta', respuesta(buena), { 'Validar y buscar en el catálogo': p });
  assert.equal(r.ok, true);
  assert.ok(r.burbujas.length >= 2);
  assert.equal(r.estado.lineas[0].cantidad, 2);
  assert.equal(r.medicion.llamadas, 1);
});

test('si falla, pide el reintento y después el texto seguro', async () => {
  const p = await preparado();
  const r = await correr('Aplicar pedido y revisar respuesta', { error: 'timeout' }, { 'Validar y buscar en el catálogo': p });
  assert.equal(r.ok, false);
  assert.notEqual(r.pedido.model, p.pedido.model);
  const otros = { 'Aplicar pedido y revisar respuesta': r };
  const bien = await correr('Revisar el reintento', respuesta(buena), otros);
  assert.equal(bien.medicion.respaldo, true);
  assert.equal(bien.medicion.textoSeguro, false);
  const mal = await correr('Revisar el reintento', { error: 'x' }, otros);
  assert.equal(mal.medicion.textoSeguro, true);
  assert.ok(mal.burbujas.every(Boolean));
});

test('el camino de audios y fotos pasa a texto o pide reenviar', async () => {
  const web = { body: { mensaje: '', audio: { data: 'AAAA', mime: 'audio/ogg' }, historial: [], estado: null, cliente } };
  const p = await correr('Preparar la lectura del archivo', web);
  assert.equal(p.pedido.messages[0].content[1].type, 'input_audio');
  const foto = await correr('Preparar la lectura del archivo', { body: { foto: { data: 'AAAA', mime: 'image/png' } } });
  assert.equal(foto.pedido.messages[0].content[1].type, 'image_url');
  const otros = { 'Recibir mensaje del cliente': web };
  const leido = await correr('Pasar lo leído a texto', { choices: [{ message: { content: 'quiero dos aguas' } }] }, otros);
  assert.equal(leido.legible, true);
  assert.equal(leido.body.mensaje, 'quiero dos aguas');
  assert.equal('audio' in leido.body, false);
  const nada = await correr('Pasar lo leído a texto', { choices: [{ message: { content: 'ILEGIBLE' } }] }, otros);
  assert.equal(nada.legible, false);
  assert.ok(nada.burbujas[0]);
});

test('el revisor de lienzo detecta cada problema', () => {
  const n = (name, x, y, extra = {}) => ({ name, type: 'n8n-nodes-base.code', position: [x, y], parameters: {}, ...extra });
  const nota = (name, content) => ({ name, type: 'n8n-nodes-base.stickyNote', position: [-64, -64], parameters: { content, width: 640, height: 320 } });
  const sano = { nodes: [n('Hacer uno', 0, 0), n('Hacer dos', 224, 0), nota('N', '## 1. Algo\nQué hace.')], connections: { 'Hacer uno': { main: [[{ node: 'Hacer dos' }]] } } };
  assert.deepEqual(revisarLienzo(sano), []);
  const con = (nodes, connections = sano.connections) => revisarLienzo({ nodes: [...sano.nodes, ...nodes], connections }).join('\n');
  assert.match(con([n('Code1', 448, 0)]), /nombre por defecto/);
  assert.match(con([n('Raro', 450, 0)]), /grilla/);
  assert.match(con([n('Encima', 16, 16)]), /superpone/);
  assert.match(con([n('Lejos', 2000, 0)]), /fuera de una nota/);
  assert.match(con([nota('M', '## 2. Sola')]), /sin explicación/);
  assert.match(con([], { 'Hacer dos': { main: [[{ node: 'Hacer uno' }]] } }), /hacia atrás/);
  assert.match(con([n('Suelto', 448, 0)]), /desconectado/);
  assert.match(con([n('Clave', 448, 0, { parameters: { header: 'Bearer abcdefghijklmnop1234' } })]), /secreto/);
});
