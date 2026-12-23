import { frases, palabras, raiz } from './texto.mjs';

const LARGO_MAXIMO = 4000;
const SECCIONES = ['identidad', 'voz', 'conversacion', 'pedido', 'limites', 'salida'];
const DEL_TURNO = /<\/?(fecha|cliente|sedes|pedido_abierto|catalogo|historial|mensaje)\b|\b\d{4}-\d{2}-\d{2}\b/;
const GRITOS = /(?<!\p{L})(NUNCA|SIEMPRE|CRITICAL|CRÍTICO|IMPORTANTE|JAMÁS|OBLIGATORIO|NEVER|ALWAYS|MUST)(?!\p{L})/u;
const EJEMPLO = /["«“]([^"«»“”\n]*\s[^"«»“”\n]*\s[^"«»“”\n]*)["»”]/;
const CONECTORES = new Set('de la el los las un una y o a en con sin por para que se lo le es si no al del su sus como mas solo cuando'.split(' '));

const nucleo = (frase) => new Set(palabras(frase).filter((p) => !CONECTORES.has(p)).map(raiz));
const solapan = (a, b) => {
  const comunes = [...a].filter((p) => b.has(p)).length;
  return Math.min(a.size, b.size) >= 4 && comunes / Math.min(a.size, b.size) >= 0.8;
};

export function revisarPrompt(texto) {
  const problemas = [];
  const problema = (nombre, motivo) => problemas.push({ nombre, motivo });
  if (texto.length > LARGO_MAXIMO) problema('largo', `tiene ${texto.length} caracteres y el máximo es ${LARGO_MAXIMO}`);
  for (const seccion of SECCIONES) {
    const abre = texto.split(`<${seccion}>`).length - 1;
    const cierra = texto.split(`</${seccion}>`).length - 1;
    if (abre !== 1 || cierra !== 1) problema('secciones', `<${seccion}> abre ${abre} y cierra ${cierra} veces`);
  }
  const reglas = SECCIONES.flatMap((seccion) => frases(texto.split(`<${seccion}>`)[1]?.split(`</${seccion}>`)[0]).map((frase) => ({ seccion, frase, palabras: nucleo(frase) })));
  reglas.forEach((a, i) => {
    const otra = reglas.slice(i + 1).find((b) => b.seccion !== a.seccion && solapan(a.palabras, b.palabras));
    if (otra) problema('regla_repetida', `${a.seccion} y ${otra.seccion} dicen lo mismo: ${a.frase}`);
  });
  if (GRITOS.test(texto)) problema('gritos', `evitar mayúsculas de énfasis: ${texto.match(GRITOS)[0]}`);
  if (EJEMPLO.test(texto)) problema('frase_de_ejemplo', `el modelo copia las frases entre comillas: ${texto.match(EJEMPLO)[0]}`);
  if (DEL_TURNO.test(texto)) problema('dato_del_turno', `el prompt estable no lleva datos del turno: ${texto.match(DEL_TURNO)[0]}`);
  return problemas;
}
