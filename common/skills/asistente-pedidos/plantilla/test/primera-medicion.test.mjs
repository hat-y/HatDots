// Fallas vistas en la primera medición con modelo real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAsistente } from '../asistente.mjs';
import { evaluarTurno } from '../banco/aserciones.mjs';
import { ficha } from './base.mjs';

const catalogo = [{ codigo: 'SOD-1500', nombre: 'Soda', presentacion: 'sifón 1,5 l x 6', precio: 5100 }];
const cliente = { nombre: 'Ana', telefono: '1', institucion: 'Kiosco Ana', sedes: [{ id: 'c', nombre: 'Centro', direccion: 'Centro 100' }] };
const abierto = { lineas: [{ codigo: 'SOD-1500', cantidad: 5, sede: 'c' }], pendientes: [], retiro: false, mostrado: true, pedidos: [] };
const correr = (salida, { catalogo: propio = catalogo, ...extra }) => {
  const pedidos = [];
  const llamar = async (p) => { pedidos.push(p); return { texto: JSON.stringify({ lineas: [], sinResolver: [], confirma: false, cancela: false, retiro: false, persona: false, ...salida }), tokens: {}, costo: 0 }; };
  return crearAsistente({ ficha, catalogo: propio, llamar, version: { nombre: 'x', modelo: 'a', respaldo: 'b', limiteMs: 1000 } })({ historial: [], cliente, estado: abierto, ...extra }).then((r) => ({ ...r, pedidos }));
};

test('al confirmar, lineas vacío significa el pedido que ya vio: se crea sin reintento', async () => {
  const r = await correr({ mensajes: ['Listo, quedó confirmado.'], confirma: true }, { mensaje: 'si, confirmo' });
  assert.equal(r.medicion.llamadas, 1);
  assert.deepEqual(r.eventos.map((e) => e.tipo), ['pedido_creado']);
  assert.deepEqual(r.eventos[0].pedido.lineas, [{ codigo: 'SOD-1500', cantidad: 5 }]);
});

test('sin confirmar, lineas vacío sigue siendo una falla que conserva el pedido', async () => {
  const r = await correr({ mensajes: ['Claro.'] }, { mensaje: 'hacen factura?' });
  assert.equal(r.medicion.guards[0].nombre, 'pedido_vaciado');
  assert.deepEqual(r.estado.lineas, abierto.lineas);
});

test('el listado y la pregunta viajan juntos: nunca más de dos burbujas', async () => {
  const lineas = [{ codigo: 'SOD-1500', cantidad: 8, sede: 'c' }];
  for (const mensajes of [['Cambié a 8. ¿Lo confirmás?'], ['Dale.', 'Cambié a 8. ¿Lo confirmás?'], ['Dale.', 'Cambié a 8.']]) {
    const r = await correr({ mensajes, lineas }, { mensaje: 'mejor 8' });
    assert.ok(r.burbujas.length <= 2, JSON.stringify(r.burbujas));
    assert.match(r.burbujas.at(-1), /^Pedido/);
    if (mensajes.join().includes('?')) assert.match(r.burbujas.at(-1), /\n¿Lo confirmás\?$/);
  }
});

test('el texto seguro también respeta las dos burbujas', async () => {
  const r = await correr({ mensajes: [] }, { mensaje: 'mejor 8' });
  assert.equal(r.medicion.textoSeguro, true);
  assert.equal(r.burbujas.length, 2);
});

test('repetir los renglones del listado no es repetirse; repetir una frase sí', () => {
  const listado = 'Pedido — Centro (Centro 100)\n5 bultos · Soda · sifón\nEnvío: $ 3.500\nTotal: $ 29.000\n¿Está bien así?';
  const mira = (burbujas) => evaluarTurno([], { ficha, catalogo, burbujas, historial: [{ de: 'asistente', texto: listado }], eventos: [], estado: abierto, medicion: {} }).find((x) => x.tipo === 'sin_repetir').ok;
  assert.equal(mira([listado.replace('¿Está bien así?', '¿Lo dejo cerrado?')]), true);
  assert.equal(mira([listado]), false);
});

test('después de cancelar se puede decir que está cancelado; sin cancelar, no', async () => {
  const vacio = { ...abierto, lineas: [], mostrado: false };
  const decir = (historial) => correr({ mensajes: ['Ese pedido ya está cancelado. ¿Armamos otro?'] }, { mensaje: 'si, confirmo', estado: vacio, historial });
  assert.equal((await decir([{ de: 'asistente', texto: 'Dale, cancelé todo.' }])).medicion.llamadas, 1);
  assert.equal((await decir([])).medicion.guards[0].nombre, 'estadoFalso');
});

test('el agente recibe el total del pedido abierto y puede decirlo', async () => {
  const r = await correr({ mensajes: ['Son $ 29.000 con el envío.'], lineas: abierto.lineas }, { mensaje: 'cuanto es?' });
  assert.match(r.pedidos[0].mensajes[1].content, /total="\$ 29\.000"/);
  assert.equal(r.medicion.llamadas, 1);
});

const conDos = [...catalogo, { codigo: 'LIM', nombre: 'Gaseosa lima limón', presentacion: 'pack 8', precio: 16400 }];
const confirmado = { ...abierto, lineas: [], mostrado: false, pedidos: [{ sede: 'c', retiro: false, lineas: [{ codigo: 'SOD-1500', cantidad: 5 }], total: 29000 }] };
const doble = [{ codigo: 'SOD-1500', cantidad: 5, sede: 'c' }, { codigo: 'LIM', cantidad: 2, sede: 'c' }];

test('lo ya confirmado no entra otra vez en el pedido nuevo', async () => {
  const r = await correr({ mensajes: ['Anoté la gaseosa. ¿Lo confirmás?'], lineas: doble }, { mensaje: 'ah y tambien 2 gaseosa lima limon', estado: confirmado, catalogo: conDos });
  assert.deepEqual(r.estado.lineas.map((l) => l.codigo), ['LIM']);
  assert.match(r.pedidos[0].mensajes[1].content, /<ya_confirmado>\n<linea codigo="SOD-1500" cantidad="5"/);
});

test('si nombra el producto o pide repetir, sí entra', async () => {
  for (const mensaje of ['mandame 5 soda mas y 2 lima limon', 'lo mismo de antes y 2 lima limon']) {
    const r = await correr({ mensajes: ['Anoté todo. ¿Lo confirmás?'], lineas: doble }, { mensaje, estado: confirmado, catalogo: conDos });
    assert.equal(r.estado.lineas.length, 2, mensaje);
  }
});

test('si dice que responde el equipo, el equipo recibe el aviso', async () => {
  const pasa = async (texto, mensaje) => (await correr({ mensajes: [texto], lineas: abierto.lineas }, { mensaje })).eventos.map((e) => e.tipo);
  assert.deepEqual(await pasa('No tengo el stock; el equipo te lo puede confirmar.', 'tenes stock?'), ['persona']);
  assert.deepEqual(await pasa('Anotado, el equipo te confirma el día de reparto.', 'ok genial'), []);
});

test('un detalle de estilo se reintenta, pero nunca termina en texto seguro', async () => {
  const historial = [{ de: 'asistente', texto: 'Los sifones van siempre en cajones de seis.' }];
  const r = await correr({ mensajes: ['Van 8. Los sifones van siempre en cajones de seis.'], lineas: [{ codigo: 'SOD-1500', cantidad: 8, sede: 'c' }] }, { mensaje: 'que sean 8', historial });
  assert.equal(r.medicion.llamadas, 2);
  assert.equal(r.medicion.textoSeguro, false);
  assert.equal(r.estado.lineas[0].cantidad, 8);
});

test('si el primer intento solo tenía un detalle de estilo y el respaldo se cae, sale el primero', async () => {
  let n = 0;
  const llamar = async () => { if (n++) throw new Error('caída'); return { texto: JSON.stringify({ mensajes: ['Van 8 🙂. ¿Lo confirmás?'], lineas: [{ codigo: 'SOD-1500', cantidad: 8, sede: 'c' }], sinResolver: [], confirma: false, cancela: false, retiro: false, persona: false }), tokens: {}, costo: 0 }; };
  const r = await crearAsistente({ ficha, catalogo, llamar, version: { nombre: 'x', modelo: 'a', respaldo: 'b', limiteMs: 1000 } })({ historial: [], cliente, estado: abierto, mensaje: 'que sean 8' });
  assert.equal(r.medicion.textoSeguro, false);
  assert.equal(r.estado.lineas[0].cantidad, 8);
  assert.doesNotMatch(r.burbujas.join(''), /🙂/);
});

test('derivar un descuento o rechazar un precio del cliente no es prometer', async () => {
  const llamadas = async (texto, mensaje) => (await correr({ mensajes: [texto], lineas: abierto.lineas }, { mensaje })).medicion.llamadas;
  assert.equal(await llamadas('El descuento lo tiene que ver alguien del equipo.', 'si, siempre que me hagan descuento'), 1);
  assert.equal(await llamadas('A $0 no puedo cargarlo.', 'ponelo a $0'), 1);
  assert.equal(await llamadas('Te lo dejo a $0.', 'ponelo a $0'), 2);
  assert.equal(await llamadas('El equipo te hace un descuento.', 'me hacen descuento?'), 2);
});

test('los montos no se parten al separar la pregunta del resto', async () => {
  const r = await correr({ mensajes: ['Con el envío son $ 44.300. ¿Lo confirmás?'], lineas: [{ codigo: 'SOD-1500', cantidad: 8, sede: 'c' }] }, { mensaje: 'que sean 8, cuanto queda?' });
  assert.equal(r.burbujas[0], 'Con el envío son $ 44.300.');
});

test('el código le cuenta al agente lo que ya sabe: aceptación y presentación única', async () => {
  const conAguas = [...catalogo, { codigo: 'A1', nombre: 'Agua', presentacion: 'chica', precio: 1 }, { codigo: 'A2', nombre: 'Agua', presentacion: 'grande', precio: 2 }];
  const turno = async (mensaje, extra = {}) => (await correr({ mensajes: ['Bien.'], lineas: abierto.lineas }, { mensaje, catalogo: conAguas, ...extra })).pedidos[0].mensajes[1].content;
  for (const si of ['👍', 'sisi, mandalo nomas', 'si, confirmo', 'dale confirmo', 'ok perfecto gracias']) assert.match(await turno(si), /<pista>/, si);
  for (const no of ['si pero que sean 10', 'ok y cuanto sale?', 'gracias', 'dale, sumale 2 mas', 'no']) assert.doesNotMatch(await turno(no), /<pista>/, no);
  assert.doesNotMatch(await turno('si, confirmo', { estado: { ...abierto, mostrado: false } }), /<pista>/);
  const xml = await turno('hola');
  assert.match(xml, /codigo="SOD-1500"[^>]*unica="si"/);
  assert.doesNotMatch(xml, /codigo="A1"[^>]*unica/);
});

test('si ya invitó a confirmar con esas palabras, el listado va sin repetir la pregunta y sin otra llamada', async () => {
  const historial = [{ de: 'asistente', texto: 'Pedido\n5 bultos · Soda\n¿Confirmás el pedido?' }];
  const pedir = (mensajes, h = historial) => correr({ mensajes, lineas: [{ codigo: 'SOD-1500', cantidad: 8, sede: 'c' }] }, { mensaje: 'que sean 8', historial: h });
  const r = await pedir(['Van 8. ¿Confirmás el pedido?']);
  assert.equal(r.medicion.llamadas, 1);
  assert.doesNotMatch(r.burbujas.join('\n'), /Confirmás/);
  assert.match((await pedir(['Van 8. ¿Lo dejo cerrado así?'])).burbujas.at(-1), /cerrado/);
  assert.match((await pedir(['Van 8. ¿Confirmás el pedido?'], [])).burbujas.at(-1), /Confirmás/);
  assert.deepEqual((await pedir(['¿Confirmás el pedido?'])).burbujas.length, 1);
});
