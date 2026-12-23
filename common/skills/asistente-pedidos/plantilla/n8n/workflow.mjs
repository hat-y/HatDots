import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { validarFicha, validarCatalogo } from '../ficha.mjs';
import { URL_OPENROUTER } from '../openrouter.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const leer = (nombre) => readFileSync(resolve(raiz, nombre), 'utf8');
const ficha = JSON.parse(leer('empresa.json'));
const catalogo = JSON.parse(leer('catalogo.json'));
const version = JSON.parse(leer('version.json'));
const errores = [...validarFicha(ficha), ...validarCatalogo(catalogo)];
if (errores.length) throw new Error(`Datos inválidos:\n${errores.join('\n')}`);
const { armarPrompt } = await import(pathToFileURL(resolve(raiz, version.prompt ?? 'prompt.mjs')).href);

// Los nodos de código de n8n no importan módulos: se pegan los mismos archivos que usa el asistente local.
const pegar = (archivo) => leer(archivo).replace(/^import .*\n/gm, '').replace(/^export /gm, '');
const FUENTES = ['texto.mjs', 'ficha.mjs', 'catalogo.mjs', 'prompt.mjs', 'motor.mjs', 'guards.mjs', 'openrouter.mjs', 'turno.mjs'].map(pegar).join('\n');
const DATOS = Object.entries({ FICHA: ficha, CATALOGO: catalogo, VERSION: version, SISTEMA: armarPrompt(ficha) })
  .map(([nombre, valor]) => `const ${nombre} = ${JSON.stringify(valor)};`).join('\n');
const codigo = (cuerpo) => `${FUENTES}\n${DATOS}\n${cuerpo.trim()}\n`;

const PEDIDO = (modelo, fallas) => `cuerpoOpenRouter({ modelo: VERSION.${modelo}, mensajes: mensajesDelModelo(SISTEMA, contexto${fallas}), esquema: ESQUEMA, razonamiento: VERSION.razonamiento })`;

const prepararLectura = `
const { body = {} } = $input.first().json;
return [{ json: { inicio: Date.now(), pedido: pedidoDeLectura(VERSION.respaldo, body) } }];`;

const pasarATexto = `
const { audio, foto, ...body } = $('Recibir mensaje del cliente').first().json.body || {};
const lectura = { inicio: $('Preparar la lectura del archivo').first().json?.inicio };
let texto = '';
try {
  const respuesta = leerOpenRouter($input.first().json);
  Object.assign(lectura, { tokens: respuesta.tokens, costo: respuesta.costo });
  texto = respuesta.texto.trim();
} catch (error) {
  lectura.error = String(error.message);
}
if (texto && !/^\\W*ILEGIBLE\\W*$/i.test(texto)) {
  return [{ json: { legible: true, lectura, body: { ...body, mensaje: [texto, body.mensaje].filter(Boolean).join('\\n') } } }];
}
const medicion = { ...nuevaMedicion(VERSION.respaldo), llamadas: 1 };
sumarConsumo(medicion, lectura);
return [{ json: { legible: false, burbujas: [pedirReenvio(FICHA, Boolean(audio))], estado: body.estado ?? null, eventos: [], medicion } }];`;

const preparar = `
const errores = [...validarFicha(FICHA), ...validarCatalogo(CATALOGO)];
if (errores.length) throw new Error(errores.join('\\n'));
const { body = {}, lectura } = $input.first().json;
const { mensaje, historial, estado, cliente } = body;
const contexto = prepararTurno({ ficha: FICHA, catalogo: CATALOGO, mensaje, historial, estado, cliente, ahora: new Date().toISOString() });
contexto.inicio = lectura?.inicio ?? Date.now();
contexto.lectura = lectura ?? null;
return [{ json: { contexto, pedido: ${PEDIDO('modelo', '')} } }];`;

const revisar = `
const { contexto } = $('Validar y buscar en el catálogo').first().json;
const medicion = nuevaMedicion(VERSION.modelo);
if (contexto.lectura) {
  medicion.llamadas += 1;
  sumarConsumo(medicion, contexto.lectura);
}
const terminar = ({ burbujas, estado, eventos }) => [{ json: { ok: true, burbujas, estado, eventos, medicion: { ...medicion, ms: Date.now() - contexto.inicio } } }];
if (!contexto.mensaje) {
  medicion.textoSeguro = true;
  return terminar(respuestaSegura({ ficha: FICHA, catalogo: CATALOGO, contexto }));
}
const revision = await evaluarIntento({ ficha: FICHA, catalogo: CATALOGO, sistema: SISTEMA, contexto, medicion, obtener: () => leerOpenRouter($input.first().json) });
if (revision.ok) return terminar(revision);
return [{ json: { ok: false, contexto, medicion, aceptable: revision.aceptable ?? null, pedido: ${PEDIDO('respaldo', ', revision.fallas')} } }];`;

const revisarReintento = `
const { contexto, medicion, aceptable } = $('Aplicar pedido y revisar respuesta').first().json;
medicion.respaldo = true;
medicion.modelo = VERSION.respaldo;
let revision = await evaluarIntento({ ficha: FICHA, catalogo: CATALOGO, sistema: SISTEMA, contexto, medicion, obtener: () => leerOpenRouter($input.first().json) });
if (!revision.ok && (revision.aceptable ?? aceptable)) revision = revision.aceptable ?? aceptable;
else if (!revision.ok) {
  medicion.textoSeguro = true;
  revision = respuestaSegura({ ficha: FICHA, catalogo: CATALOGO, contexto });
}
const { burbujas, estado, eventos } = revision;
return [{ json: { burbujas, estado, eventos, medicion: { ...medicion, ms: Date.now() - contexto.inicio } } }];`;

// Cada empresa con su dirección: dos demos en el mismo n8n no se pisan.
const RUTA = `asistente-${ficha.nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
const nodo = (name, type, typeVersion, position, parameters, extra = {}) => ({ id: name, name, type: `n8n-nodes-base.${type}`, typeVersion, position, parameters, ...extra });
const nodoCodigo = (name, position, cuerpo) => nodo(name, 'code', 2, position, { jsCode: codigo(cuerpo) });
const consulta = (name, position, timeout) => nodo(name, 'httpRequest', 4.2, position, {
  method: 'POST',
  url: URL_OPENROUTER,
  authentication: 'predefinedCredentialType',
  nodeCredentialType: 'openRouterApi',
  sendBody: true,
  specifyBody: 'json',
  jsonBody: '={{ JSON.stringify($json.pedido) }}',
  options: { timeout }
}, { onError: 'continueRegularOutput', credentials: { openRouterApi: { id: 'REEMPLAZAR', name: 'OpenRouter' } } });
const siNo = (name, position, leftValue) => nodo(name, 'if', 2.2, position, {
  conditions: {
    options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
    conditions: [{ id: name, leftValue, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
    combinator: 'and'
  },
  options: {}
});
const responder = (name, position) => nodo(name, 'respondToWebhook', 1.1, position, {
  respondWith: 'json',
  responseBody: '={{ JSON.stringify({ burbujas: $json.burbujas, estado: $json.estado, eventos: $json.eventos, medicion: $json.medicion }) }}',
  options: { responseCode: 200 }
});
const nota = (titulo, explicacion, [x, y], width, height, color) => nodo(`Nota ${titulo}`, 'stickyNote', 1, [x, y], { content: `## ${titulo}\n${explicacion}`, width, height, color });
const a = (...destinos) => ({ main: destinos.map((d) => [{ node: d, type: 'main', index: 0 }]) });

export const workflow = {
  name: `${ficha.nombre} - Asistente de pedidos`,
  settings: { executionOrder: 'v1' },
  nodes: [
    nodo('Recibir mensaje del cliente', 'webhook', 2, [0, 0], { httpMethod: 'POST', path: RUTA, authentication: 'headerAuth', responseMode: 'responseNode', options: {} },
      { webhookId: RUTA, credentials: { httpHeaderAuth: { id: 'REEMPLAZAR', name: 'Secreto del webhook (Header Auth)' } } }),
    siNo('¿Trae audio o foto?', [224, 0], '={{ Boolean($json.body?.audio?.data || $json.body?.foto?.data) }}'),
    nodoCodigo('Preparar la lectura del archivo', [448, -240], prepararLectura),
    consulta('Leer audio o foto', [672, -240], 20000),
    nodoCodigo('Pasar lo leído a texto', [896, -240], pasarATexto),
    siNo('¿Se entendió el archivo?', [1120, -240], '={{ $json.legible }}'),
    responder('Pedir que lo mande de nuevo', [1344, -400]),
    nodoCodigo('Validar y buscar en el catálogo', [1568, 0], preparar),
    consulta('Consultar al agente', [1792, 0], version.limiteMs),
    nodoCodigo('Aplicar pedido y revisar respuesta', [2016, 0], revisar),
    siNo('¿Pasó la revisión?', [2240, 0], '={{ $json.ok }}'),
    consulta('Consultar al modelo de respaldo', [2464, 240], version.limiteMs),
    nodoCodigo('Revisar el reintento', [2688, 240], revisarReintento),
    responder('Responder al cliente', [2912, 0]),
    nota('1. Entrada', 'Recibe el mensaje y mira si trae audio o foto.', [-64, -160], 448, 320, 7),
    nota('2. Audios y fotos', 'Pasa el archivo a texto; si no se entiende, pide que lo manden de nuevo.', [400, -528], 1056, 432, 4),
    nota('3. Preparar', 'Valida y busca en el catálogo.', [1520, -160], 192, 320, 6),
    nota('4. Agente', 'Una sola llamada al modelo.', [1744, -160], 192, 320, 5),
    nota('5. Revisar', 'El código aplica el pedido y corre los guards.', [1968, -160], 416, 320, 2),
    nota('6. Reintento', 'Solo si falló: modelo de respaldo, nueva revisión y, si no, texto seguro.', [2416, 80], 416, 320, 3),
    nota('7. Respuesta', 'Devuelve burbujas, estado y eventos.', [2864, -160], 192, 320, 7)
  ],
  connections: {
    'Recibir mensaje del cliente': a('¿Trae audio o foto?'),
    '¿Trae audio o foto?': a('Preparar la lectura del archivo', 'Validar y buscar en el catálogo'),
    'Preparar la lectura del archivo': a('Leer audio o foto'),
    'Leer audio o foto': a('Pasar lo leído a texto'),
    'Pasar lo leído a texto': a('¿Se entendió el archivo?'),
    '¿Se entendió el archivo?': a('Validar y buscar en el catálogo', 'Pedir que lo mande de nuevo'),
    'Validar y buscar en el catálogo': a('Consultar al agente'),
    'Consultar al agente': a('Aplicar pedido y revisar respuesta'),
    'Aplicar pedido y revisar respuesta': a('¿Pasó la revisión?'),
    '¿Pasó la revisión?': a('Responder al cliente', 'Consultar al modelo de respaldo'),
    'Consultar al modelo de respaldo': a('Revisar el reintento'),
    'Revisar el reintento': a('Responder al cliente')
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(resolve(raiz, 'n8n/workflow.json'), `${JSON.stringify(workflow, null, 2)}\n`);
  console.log('n8n/workflow.json generado');
}
