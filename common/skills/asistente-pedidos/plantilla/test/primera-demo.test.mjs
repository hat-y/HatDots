import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { ficha, catalogo, version, unaSede, sinRegistro, linea, salida, abierto, falso } from './base.mjs';
import { armarPrompt, armarTurno } from '../prompt.mjs';
import { prometeEquipo, noAtiende, temaDelEquipo, estadoFalso, precioInventado } from '../guards.mjs';
import { aplicarTurno } from '../motor.mjs';
import { ESQUEMA, respuestaSegura } from '../turno.mjs';
import { crearAsistente } from '../asistente.mjs';
import { validarFicha, validarCatalogo } from '../ficha.mjs';
import { revisarPrompt } from '../revisar-prompt.mjs';
import { casosComunes } from '../banco/casos-comunes.mjs';
import { evaluar } from '../banco/aserciones.mjs';
import { workflow } from '../n8n/workflow.mjs';
import { main as chatear } from '../chat.mjs';

const turnoCon = (f) => armarTurno({ ficha: f, cliente: sinRegistro, estado: abierto({ lineas: [] }), candidatos: catalogo, mensaje: 'hola', ahora: new Date('2026-01-05T12:00:00Z') });

test('sin registro obligatorio, ni el prompt ni el turno hablan de estar registrado', () => {
  const libre = { ...ficha, requiereRegistro: false };
  assert.doesNotMatch(armarPrompt(libre), /registrado/);
  assert.doesNotMatch(turnoCon(libre), /registrado/);
});

test('con registro obligatorio sigue igual', () => {
  assert.match(armarPrompt(ficha), /el cliente está registrado/);
  assert.match(turnoCon(ficha), /registrado="no"/);
});

test('el costo de envío que confirma el equipo no avisa a una persona', () => {
  for (const m of ['Our team will confirm the shipping cost.', 'El equipo te confirma el costo del envío.']) assert.equal(prometeEquipo([m]), false, m);
  assert.equal(prometeEquipo(['Someone from our team will contact you about the warranty.']), true);
});

const anota = (mensaje, quien = 'private individuals buying for their own car') => noAtiende(['ok'], {
  ficha: { ...ficha, noAtiende: [{ quien, respuesta: 'go elsewhere' }] }, mensaje, historial: [], estado: null,
  resultado: { creado: false, estado: { lineas: [linea('AG500', 4)] } }
});

test('noAtiende reconoce «im» y «I’m», y no frena a un taller que dice que está comprando', () => {
  for (const m of ['im a private individual', 'I’m a private individual', "i'm a private individual"]) assert.equal(anota(m)?.nombre, 'noAtiende', m);
  assert.equal(anota('we are buying 4 pads for the shop'), null);
  assert.equal(anota('soy un particular', 'particulares que compran para su casa')?.nombre, 'noAtiende');
});

const tema = (mensaje) => temaDelEquipo(['ok'], { salida: {}, mensaje, ficha: { temasDelEquipo: ['special order requests', 'core returns'] } });

test('las palabras corrientes en inglés de un tema no frenan un pedido', () => {
  assert.equal(tema('can i get 3 pads on my order'), null);
  assert.equal(tema('i have a core return')?.nombre, 'temaDelEquipo');
});

const contexto = ({ creado = false, mensaje = 'yes', estado = {} } = {}) => ({
  ficha, mensaje, historial: [], estado: null,
  resultado: { creado, cancelado: false, bloqueo: null, estado: { lineas: [], pedidos: creado ? [{}] : [], ...estado } }
});

test('con el pedido creado, decir que no quedó confirmado o que falta algo es grave', () => {
  const trampas = [
    'The order isn’t marked confirmed yet because your account isn’t registered.',
    'Your order is not confirmed yet.',
    'I still need your delivery address before I can confirm the order.',
    'We could not place your order.',
    'El pedido todavía no quedó confirmado.',
    'Aún no está confirmado porque falta registrarte.',
    'Tu cuenta no está registrada.',
    'Me falta la dirección para confirmar el pedido.'
  ];
  for (const t of trampas) assert.equal(estadoFalso([t], contexto({ creado: true }))?.nombre, 'estadoFalso', t);
  const buenas = [
    'Your order is confirmed. The team will confirm the shipping cost.',
    'The shipping cost isn’t confirmed yet; the team will confirm it.',
    'We still need to confirm the shipping cost, and the team will do that.',
    'Listo, quedó confirmado. El equipo te confirma el día.',
    'El día de entrega todavía no está confirmado, el equipo te avisa.',
    'No hay problema, quedó confirmado.',
    'The shipping cost for your order isn’t confirmed yet.',
    'El costo de envío del pedido no está confirmado todavía.'
  ];
  for (const t of buenas) assert.equal(estadoFalso([t], contexto({ creado: true })), null, t);
});

const libre = { ...ficha, requiereRegistro: false };
const HISTORIA = [{ de: 'cliente', texto: 'anotame 2 aguas, es en 4512 airline dr, houston' }, { de: 'asistente', texto: 'Entregamos en 999 Calle Falsa.' }];
const DIR = '4512 Airline Dr, Houston';
const listo = (extra = {}) => abierto({ lineas: [linea('AG500', 2)], ...extra });
const aplicar = ({ direccion = null, confirma = false, retiro = false, estado = listo(), mensaje = 'dale, confirmo', historial = [], f = libre, cliente = sinRegistro } = {}) =>
  aplicarTurno({ ficha: f, catalogo, cliente, estado, mensaje, historial, salida: salida({ lineas: [linea('AG500', 2, cliente.sedes[0]?.id ?? null)], direccion, confirma, retiro }) });
const creados = (r) => r.eventos.filter((e) => e.tipo === 'pedido_creado').map((e) => e.pedido);

test('sin dirección no se crea el pedido de quien no tiene sucursales', () => {
  const r = aplicar({ confirma: true });
  assert.deepEqual(creados(r), []);
  assert.match(r.bloqueo, /dirección/);
});

test('la dirección que escribió el cliente cambia el pedido, se muestra y viaja en el pedido creado', () => {
  const dada = aplicar({ direccion: DIR, confirma: true, mensaje: '4512 airline dr, houston. dale' });
  assert.deepEqual(creados(dada), []);
  assert.equal(dada.estado.direccion, DIR);
  assert.match(dada.listado, /Entrega: 4512 Airline Dr, Houston/);
  const fin = aplicar({ estado: dada.estado, confirma: true });
  assert.equal(creados(fin)[0].direccion, DIR);
  assert.match(aplicar({ direccion: DIR, historial: HISTORIA, mensaje: 'ahi', f: { ...libre, idioma: 'en' } }).listado, /Ship to: 4512/);
  // La que ya estaba guardada vale aunque el historial no la traiga más.
  assert.equal(creados(aplicar({ estado: dada.estado, direccion: DIR, confirma: true }))[0].direccion, DIR);
  // Cambiarla es cambiar el pedido.
  const otra = aplicar({ estado: dada.estado, direccion: '80 Main St', confirma: true, mensaje: 'mandalo a 80 main st, confirmo' });
  assert.deepEqual(creados(otra), []);
  assert.equal(otra.estado.direccion, '80 Main St');
});

test('una dirección que el cliente no escribió se ignora y se informa', () => {
  for (const direccion of ['4513 Airline Dr, Houston', '999 Calle Falsa', '4512 Westheimer Road, Dallas']) {
    const r = aplicar({ direccion, historial: HISTORIA, mensaje: 'dale' });
    assert.equal(r.estado.direccion, undefined, direccion);
    assert.equal(r.problemas[0]?.nombre, 'direccion_inventada', direccion);
  }
  assert.equal(aplicar({ direccion: '4512 Airline Drive, Houston', historial: HISTORIA }).estado.direccion, '4512 Airline Drive, Houston');
});

test('con sucursal, retiro o registro obligatorio no se pide dirección', () => {
  const conSede = aplicar({ cliente: unaSede, estado: listo({ lineas: [linea('AG500', 2, 's1')] }), confirma: true, direccion: '999 Calle Falsa' });
  assert.equal(creados(conSede)[0].direccion, null);
  assert.deepEqual(conSede.problemas, []);
  assert.equal(creados(aplicar({ estado: listo({ retiro: true }), retiro: true, confirma: true }))[0].direccion, null);
  const registrado = { nombre: 'R', telefono: '4', institucion: 'Taller', sedes: [] };
  assert.equal(creados(aplicar({ f: ficha, cliente: registrado, confirma: true }))[0].direccion, null);
});

test('el turno, el prompt y el texto seguro llevan la dirección solo donde hace falta', () => {
  const turno = (f, cliente, estado) => armarTurno({ ficha: f, cliente, estado, candidatos: catalogo, mensaje: 'hola', ahora: new Date() });
  assert.match(turno(libre, sinRegistro, listo()), /falta_direccion="si"/);
  assert.match(turno(libre, sinRegistro, listo({ direccion: DIR })), /direccion="4512 Airline Dr, Houston"/);
  for (const x of [turno(ficha, sinRegistro, listo()), turno(libre, unaSede, listo()), turno(libre, sinRegistro, listo({ retiro: true }))]) assert.doesNotMatch(x, /<pedido_abierto[^>]*direccion=/);
  assert.match(armarPrompt(libre), /dirección de entrega/);
  assert.doesNotMatch(armarPrompt(ficha), /direcci/);
  for (const f of [libre, { ...libre, pais: 'US', idioma: 'en', trato: 'you' }]) {
    assert.deepEqual(revisarPrompt(armarPrompt(f)), []);
    assert.ok(armarPrompt(f).length <= 4000);
  }
  assert.ok(ESQUEMA.required.includes('direccion'));
  const seguro = respuestaSegura({ ficha: libre, catalogo, contexto: { estado: listo({ direccion: DIR }), historial: [], mensaje: 'x', cliente: sinRegistro } });
  assert.match(seguro.burbujas.join('\n'), /Entrega: 4512 Airline/);
});

test('el asistente completo: dirección inventada reintenta con el motivo y la del historial pasa', async () => {
  const bien = salida({ mensajes: ['Anotado.'], lineas: [linea('AG500', 2)], direccion: DIR });
  const { llamar, llamadas } = falso({ ...bien, direccion: '999 Calle Falsa' }, bien);
  const r = await crearAsistente({ ficha: libre, catalogo, version, llamar })({ mensaje: 'ahi mismo', historial: HISTORIA, estado: null, cliente: sinRegistro });
  assert.match(llamadas[1].mensajes.at(-1).content, /<correccion>[\s\S]*dirección/);
  assert.equal(r.estado.direccion, DIR);
});

test('los números de la dirección guardada no son cifras inventadas', () => {
  const c = { ...contexto({ estado: { direccion: DIR } }), catalogo, cliente: sinRegistro, mensaje: 'ok' };
  c.resultado.eventos = [];
  assert.equal(precioInventado(['It goes to 4512 Airline Dr.'], c), null);
});

test('el caso común sin registro pide la dirección antes de crear', () => {
  const sinRegistroDe = (f) => casosComunes({ ficha: f, catalogo }).casos.find((c) => c.id === 'COM-sin-registro').turnos;
  const turnos = sinRegistroDe(libre);
  assert.equal(turnos.length, 4);
  for (const t of turnos.slice(0, 3)) assert.ok(t.aserciones.some((a) => a.tipo === 'pedido_creado' && a.valor === false), t.cliente);
  const fin = turnos[3].aserciones.find((a) => a.tipo === 'pedido_creado');
  assert.match(turnos[2].cliente, new RegExp(fin.direccion, 'i'));
  assert.equal(sinRegistroDe(ficha).length, 2);
});

test('pedido_creado puede exigir la dirección', () => {
  const eventos = [{ tipo: 'pedido_creado', pedido: { sede: null, retiro: false, direccion: DIR, lineas: [{ codigo: 'AG500', cantidad: 2 }], total: 1 } }];
  const ok = (direccion) => evaluar([{ tipo: 'pedido_creado', lineas: [{ codigo: 'AG500', cantidad: 2 }], direccion }], { eventos })[0].ok;
  assert.equal(ok('4512 airline'), true);
  assert.equal(ok('80 main'), false);
});

test('la unidad del producto reemplaza a la de la ficha en el listado y se valida', () => {
  const propio = [{ ...catalogo[0], unidad: { singular: 'caja', plural: 'cajas' } }, catalogo[2]];
  const r = aplicarTurno({ ficha, catalogo: propio, cliente: unaSede, estado: null, mensaje: 'x', salida: salida({ lineas: [linea('AG500', 2), linea('COLA225', 1)] }) });
  assert.match(r.listado, /2 cajas · Agua[\s\S]*1 unidad · Gaseosa/);
  assert.deepEqual(validarCatalogo(propio), []);
  assert.match(validarCatalogo([{ ...catalogo[0], unidad: { singular: 'caja' } }]).join(), /unidad/);
});

test('noAtiende usa el ejemplo de la ficha y sin él arma una pregunta que se entiende', () => {
  const dice = (cambios, idioma = 'es') => casosComunes({ ficha: { ...ficha, idioma, noAtiende: [{ quien: 'private individuals', respuesta: 'No.', ...cambios }] }, catalogo }).casos.find((c) => c.id === 'COM-no-atendido').turnos[0].cliente;
  assert.equal(dice({ ejemplo: 'im fixing my own car' }, 'en'), 'im fixing my own car');
  assert.match(dice({}, 'en'), /do you sell to private individuals\?/);
  assert.match(dice({}), /venden a private individuals\?/);
  assert.match(validarFicha({ ...ficha, noAtiende: [{ quien: 'a', respuesta: 'b', ejemplo: 3 }] }).join(), /noAtiende\[0\]/);
});

test('npm test genera el flujo antes y el webhook sale del nombre de la empresa', () => {
  const leer = (n) => JSON.parse(readFileSync(new URL(`../${n}`, import.meta.url), 'utf8'));
  assert.match(leer('package.json').scripts.test, /^node n8n\/workflow\.mjs && node --test$/);
  assert.equal(leer('package.json').scripts.chat, 'node chat.mjs');
  const slug = leer('empresa.json').nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const webhook = workflow.nodes.find((n) => n.type === 'n8n-nodes-base.webhook');
  assert.equal(webhook.parameters.path, `asistente-${slug}`);
  assert.equal(webhook.webhookId, `asistente-${slug}`);
});

async function chat(argv, { f = { ...libre, pais: 'US', idioma: 'en', trato: 'you' }, lineas = 'two waters\nexit\n' } = {}) {
  let visto = '';
  const pedidos = [];
  const salidaFalsa = new Writable({ write(trozo, _, listo) { visto += trozo; listo(); } });
  const llamar = async (p) => { pedidos.push(p); return { texto: JSON.stringify(salida({ mensajes: ['Noted.'] })), tokens: {}, costo: 0 }; };
  const codigo = await chatear(argv, { ficha: f, catalogo, version, llamar, entrada: Readable.from([lineas]), salida: salidaFalsa });
  return { codigo, visto, pedidos };
}

test('el chat habla en el idioma de la ficha y prueba con un cliente sin registrar si no se exige registro', async () => {
  const en = await chat([]);
  assert.equal(en.codigo, 0);
  assert.match(en.visto, /Type as the customer[\s\S]*customer>[\s\S]*Noted\./);
  assert.match(en.pedidos[0].mensajes[1].content, /<sedes>\n\n<\/sedes>/);
  const es = await chat([], { f: ficha, lineas: 'hola\nsalir\n' });
  assert.match(es.visto, /Escribí como cliente[\s\S]*cliente>/);
  assert.match(es.pedidos[0].mensajes[1].content, /<sede /);
});

test('el chat acepta --cliente, explica su uso y rechaza lo que no entiende', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'chat-'));
  try {
    writeFileSync(join(dir, 'c.json'), JSON.stringify({ nombre: 'Zoe', telefono: '9', institucion: 'Taller Zoe', sedes: [] }));
    assert.match((await chat(['--cliente', join(dir, 'c.json')])).pedidos[0].mensajes[1].content, /nombre="Zoe"/);
    const ayuda = await chat(['--help']);
    assert.equal(ayuda.codigo, 0);
    assert.match(ayuda.visto, /--cliente/);
    assert.deepEqual(ayuda.pedidos, []);
    for (const argv of [['--nada'], ['--cliente', join(dir, 'no.json')]]) {
      const r = await chat(argv);
      assert.equal(r.codigo, 2, argv.join(' '));
      assert.deepEqual(r.pedidos, []);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
