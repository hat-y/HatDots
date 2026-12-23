import test from 'node:test';
import assert from 'node:assert/strict';
import { crearLlamar } from '../llamar.mjs';

const pedido = { modelo: 'a/b', mensajes: [{ role: 'user', content: 'x' }], esquema: { type: 'object' }, limiteMs: 1000 };
const cuerpo = { choices: [{ message: { content: '{"a":1}' } }], usage: { prompt_tokens: 10, completion_tokens: 4, cost: 0.002, prompt_tokens_details: { cached_tokens: 8 } } };

test('llama a OpenRouter con salida estructurada y devuelve texto, tokens y costo', async () => {
  let visto;
  const llamar = crearLlamar({ apiKey: 'clave-falsa', fetch: async (url, o) => { visto = { url, ...o }; return { ok: true, json: async () => cuerpo }; } });
  assert.deepEqual(await llamar(pedido), { texto: '{"a":1}', tokens: { entrada: 10, salida: 4, cache: 8 }, costo: 0.002 });
  assert.match(visto.url, /openrouter\.ai\/api\/v1\/chat\/completions/);
  assert.equal(visto.headers.authorization, 'Bearer clave-falsa');
  const b = JSON.parse(visto.body);
  assert.equal(b.response_format.type, 'json_schema');
  assert.equal(b.response_format.json_schema.strict, true);
  assert.deepEqual(b.usage, { include: true });
  assert.equal('reasoning' in b, false);
  await llamar({ ...pedido, razonamiento: 'low' });
  assert.deepEqual(JSON.parse(visto.body).reasoning, { effort: 'low' });
});

test('falla con error HTTP, sin contenido, sin clave o por tiempo', async () => {
  const con = (fetch) => crearLlamar({ apiKey: 'k', fetch })(pedido);
  await assert.rejects(con(async () => ({ ok: false, status: 429, json: async () => ({}) })), /429/);
  await assert.rejects(con(async () => ({ ok: true, json: async () => ({ choices: [] }) })), /contenido/);
  await assert.rejects(crearLlamar({ apiKey: '', fetch: async () => assert.fail('no debe llamar') })(pedido), /OPENROUTER_API_KEY/);
  const lento = (url, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)));
  await assert.rejects(crearLlamar({ apiKey: 'k', fetch: lento })({ ...pedido, limiteMs: 20 }));
});
