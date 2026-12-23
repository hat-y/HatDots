export const normalizar = (texto) => String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const palabras = (texto) => normalizar(texto).match(/[a-z0-9]+/g) ?? [];
export const raiz = (palabra) => (palabra.length > 3 ? palabra.replace(/s$/, '').replace(/([^aeiou])e$/, '$1') : palabra);
// El punto de «29.000» o de una dirección web no cierra una frase.
export const frases = (texto) => String(texto ?? '').split(/(?<=[.!?])\s+|\n+/).map((f) => f.trim()).filter(Boolean);
