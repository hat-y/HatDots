import { palabras, raiz } from './texto.mjs';

const CATALOGO_CHICO = 40;
const MAXIMO_CANDIDATOS = 30;
const VACIAS = new Set('de la el los las un una unos unas y o a en con sin por para que me te se quiero queria mandame manda dame necesito tienen tenes hay mas favor hola buenas gracias the of and a an to for with i we you need want please send'.split(' '));

const terminos = (texto) => palabras(texto).filter((p) => !VACIAS.has(p)).map(raiz);

function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function parecido(consulta, termino) {
  if (consulta === termino) return 2;
  if (/\d/.test(consulta) || consulta.length < 4) return 0;
  return distancia(consulta, termino) <= (consulta.length >= 8 ? 2 : 1) ? 1 : 0;
}

export function buscarCatalogo(catalogo, { mensaje = '', historial = [], estado = null } = {}) {
  if (catalogo.length <= CATALOGO_CHICO) return catalogo;
  const antes = historial.filter((h) => h?.de === 'cliente').slice(-3).map((h) => h.texto).join(' ');
  const consultas = [...terminos(mensaje).map((t) => [t, 3]), ...terminos(antes).map((t) => [t, 1])];
  const pedidos = new Set((estado?.lineas ?? []).map((l) => String(l.codigo)));
  return catalogo
    .map((producto) => {
      const propios = terminos([producto.codigo, producto.nombre, producto.presentacion, ...(producto.alias ?? [])].join(' '));
      const puntos = consultas.reduce((suma, [consulta, peso]) => suma + peso * Math.max(0, ...propios.map((t) => parecido(consulta, t))), 0);
      return { producto, puntos: pedidos.has(String(producto.codigo)) ? Infinity : puntos };
    })
    .filter((c) => c.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, MAXIMO_CANDIDATOS)
    .map((c) => c.producto);
}
