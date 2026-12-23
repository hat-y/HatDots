// Datos propios de las pruebas: cambiar empresa.json o catalogo.json de una demo no las rompe.
export const ficha = {
  nombre: 'Bebidas Prueba', rubro: 'distribuidora de bebidas', descripcion: 'Distribuye bebidas a comercios.',
  pais: 'AR', idioma: 'es', trato: 'vos', emojis: false, zonaHoraria: 'America/Argentina/Buenos_Aires', moneda: 'ARS',
  unidad: { singular: 'unidad', plural: 'unidades' }, vendeA: 'kioscos, bares y almacenes',
  noAtiende: [{ quien: 'particulares que compran para su casa', respuesta: 'Vendemos solo a comercios; para tu casa conviene un supermercado.' }],
  datos: { horario: 'Lunes a sábado de 8 a 17.', pago: 'Efectivo o transferencia.' },
  envio: { costo: 3500, retiro: true }, requiereRegistro: true,
  temasDelEquipo: ['reclamos por productos rotos o vencidos', 'cuenta corriente y plazos de pago']
};
export const catalogo = [
  { codigo: 'AG500', nombre: 'Agua mineral', presentacion: 'pack 12 x 500 ml', alias: ['agüita'], precio: 6000 },
  { codigo: 'AG15', nombre: 'Agua mineral', presentacion: 'pack 6 x 1,5 l', precio: 5400 },
  { codigo: 'COLA225', nombre: 'Gaseosa cola', presentacion: 'pack 8 x 2,25 l', alias: ['coca'], precio: 14000 },
  { codigo: 'FER', nombre: 'Fernet', presentacion: 'caja 6 x 750 ml', precio: null }
];
export const version = { nombre: 'prueba', modelo: 'principal/x', respaldo: 'respaldo/y', limiteMs: 9000 };
export const unaSede = { nombre: 'Ana', telefono: '1', institucion: 'Kiosco Ana', sedes: [{ id: 's1', nombre: 'Centro', direccion: 'Mitre 100' }] };
export const dosSedes = { nombre: 'Beto', telefono: '2', institucion: 'Bar Beto', sedes: [{ id: 's1', nombre: 'Centro', direccion: 'Mitre 100' }, { id: 's2', nombre: 'Norte', direccion: 'Salta 250' }] };
export const sinRegistro = { nombre: 'Cora', telefono: '3', institucion: null, sedes: [] };
export const linea = (codigo, cantidad, sede = null) => ({ codigo, cantidad, sede });
export const salida = (extra = {}) => ({ mensajes: ['Anotado, ¿lo confirmás?'], lineas: [], sinResolver: [], confirma: false, cancela: false, retiro: false, persona: false, ...extra });
export const abierto = (extra = {}) => ({ lineas: [linea('AG500', 2, 's1')], pendientes: [], retiro: false, mostrado: true, pedidos: [], ...extra });

export function falso(...respuestas) {
  const llamadas = [];
  const llamar = async (pedido) => {
    llamadas.push(pedido);
    const r = respuestas[Math.min(llamadas.length, respuestas.length) - 1];
    if (r instanceof Error) throw r;
    return { texto: typeof r === 'string' ? r : JSON.stringify(r), tokens: { entrada: 100, salida: 20, cache: 50 }, costo: 0.001 };
  };
  return { llamar, llamadas };
}
