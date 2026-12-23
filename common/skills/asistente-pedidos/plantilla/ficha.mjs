const PAISES = ['AR', 'CO', 'US'];
const IDIOMAS = ['es', 'en'];
const TRATOS = ['vos', 'usted', 'tú', 'you'];

const esTexto = (v) => typeof v === 'string' && v.trim().length > 0;
const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const esImporte = (v) => v === null || (Number.isFinite(v) && v >= 0);
const zonaValida = (zona) => { try { new Intl.DateTimeFormat('en-US', { timeZone: zona }); return true; } catch { return false; } };

export function validarFicha(ficha) {
  if (!esObjeto(ficha)) return ['ficha: debe ser un objeto'];
  const errores = [];
  const exigir = (ok, campo, que) => { if (!ok) errores.push(`${campo}: ${que}`); };
  for (const campo of ['nombre', 'rubro', 'descripcion', 'vendeA', 'moneda']) exigir(esTexto(ficha[campo]), campo, 'falta un texto');
  exigir(PAISES.includes(ficha.pais), 'pais', `debe ser ${PAISES.join(', ')}`);
  exigir(IDIOMAS.includes(ficha.idioma), 'idioma', `debe ser ${IDIOMAS.join(' o ')}`);
  exigir(TRATOS.includes(ficha.trato), 'trato', `debe ser ${TRATOS.join(', ')}`);
  exigir(typeof ficha.emojis === 'boolean', 'emojis', 'debe ser true o false');
  exigir(typeof ficha.requiereRegistro === 'boolean', 'requiereRegistro', 'debe ser true o false');
  exigir(esTexto(ficha.zonaHoraria) && zonaValida(ficha.zonaHoraria), 'zonaHoraria', 'no es una zona horaria conocida');
  for (const campo of ['singular', 'plural']) exigir(esTexto(ficha.unidad?.[campo]), `unidad.${campo}`, 'falta un texto');
  exigir(esImporte(ficha.envio?.costo), 'envio.costo', 'debe ser un número de 0 o más, o null');
  exigir(typeof ficha.envio?.retiro === 'boolean', 'envio.retiro', 'debe ser true o false');
  exigir(esObjeto(ficha.datos), 'datos', 'debe ser un objeto de textos');
  for (const [nombre, valor] of Object.entries(esObjeto(ficha.datos) ? ficha.datos : {})) exigir(esTexto(valor), `datos.${nombre}`, 'debe ser un texto');
  exigir(Array.isArray(ficha.noAtiende), 'noAtiende', 'debe ser una lista');
  (Array.isArray(ficha.noAtiende) ? ficha.noAtiende : []).forEach((n, i) => exigir(esTexto(n?.quien) && esTexto(n?.respuesta), `noAtiende[${i}]`, 'necesita quien y respuesta'));
  (Array.isArray(ficha.noAtiende) ? ficha.noAtiende : []).forEach((n, i) => exigir(n?.ejemplo === undefined || esTexto(n.ejemplo), `noAtiende[${i}].ejemplo`, 'debe ser un texto'));
  exigir(Array.isArray(ficha.temasDelEquipo) && ficha.temasDelEquipo.every(esTexto), 'temasDelEquipo', 'debe ser una lista de textos');
  return errores;
}

export function validarCatalogo(catalogo) {
  if (!Array.isArray(catalogo) || !catalogo.length) return ['catalogo: debe ser una lista con al menos un producto'];
  const errores = [];
  const vistos = new Set();
  catalogo.forEach((producto, i) => {
    const exigir = (ok, campo, que) => { if (!ok) errores.push(`catalogo[${i}].${campo}: ${que}`); };
    for (const campo of ['codigo', 'nombre', 'presentacion']) exigir(esTexto(producto?.[campo]), campo, 'falta un texto');
    exigir(!vistos.has(producto?.codigo), 'codigo', `repetido (${producto?.codigo})`);
    vistos.add(producto?.codigo);
    exigir(producto?.precio === undefined || esImporte(producto.precio), 'precio', 'debe ser un número de 0 o más, o null');
    exigir(producto?.unidad === undefined || (esTexto(producto.unidad?.singular) && esTexto(producto.unidad?.plural)), 'unidad', 'necesita singular y plural');
    exigir(producto?.alias === undefined || (Array.isArray(producto.alias) && producto.alias.every(esTexto)), 'alias', 'debe ser una lista de textos');
  });
  return errores;
}
