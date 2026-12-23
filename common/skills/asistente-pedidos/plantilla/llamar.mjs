import { URL_OPENROUTER, cuerpoOpenRouter, leerOpenRouter } from './openrouter.mjs';

export function crearLlamar({ fetch = globalThis.fetch, apiKey } = {}) {
  return async (pedido) => {
    const clave = apiKey ?? process.env.OPENROUTER_API_KEY;
    if (!clave) throw new Error('falta la variable OPENROUTER_API_KEY');
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(new Error(`sin respuesta en ${pedido.limiteMs} ms`)), pedido.limiteMs);
    try {
      const respuesta = await fetch(URL_OPENROUTER, {
        method: 'POST',
        headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json' },
        body: JSON.stringify(cuerpoOpenRouter(pedido)),
        signal: corte.signal
      });
      if (!respuesta.ok) throw new Error(`OpenRouter respondió ${respuesta.status}`);
      return leerOpenRouter(await respuesta.json());
    } finally {
      clearTimeout(reloj);
    }
  };
}

export const llamar = crearLlamar();
