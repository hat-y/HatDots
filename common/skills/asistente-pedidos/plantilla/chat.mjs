// Prueba a mano: con OPENROUTER_API_KEY en el entorno, `npm run chat`.
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { crearAsistente } from './asistente.mjs';
import { llamar as llamarModelo } from './llamar.mjs';

const TEXTOS = {
  es: { inicio: 'Escribí como cliente. «salir» termina.', quien: 'cliente', nombre: 'Cliente de prueba', comercio: 'Comercio de prueba', sede: { id: 'centro', nombre: 'Centro', direccion: 'Calle 1' }, evento: 'evento', llamadas: 'llamada(s)', seguro: 'texto seguro' },
  en: { inicio: 'Type as the customer. "exit" ends.', quien: 'customer', nombre: 'Test customer', comercio: 'Test shop', sede: { id: 'main', nombre: 'Main', direccion: '1 Test St' }, evento: 'event', llamadas: 'call(s)', seguro: 'safe text' }
};
const USO = `Uso: npm run chat -- [--cliente archivo.json]
  --cliente  { "nombre", "telefono", "institucion": texto o null, "sedes": [{ "id", "nombre", "direccion" }] }
Sin --cliente: registrado y con una sucursal si la ficha exige registro; si no, sin registrar y sin sucursales.
Habla en el idioma de la ficha. «salir» o «exit» termina.`;

function clienteDePrueba({ requiereRegistro }, textos) {
  const base = { nombre: textos.nombre, telefono: '0' };
  return requiereRegistro ? { ...base, institucion: textos.comercio, sedes: [textos.sede] } : { ...base, institucion: null, sedes: [] };
}

const leer = (ruta) => JSON.parse(readFileSync(ruta, 'utf8'));
const propio = (nombre) => leer(new URL(`./${nombre}`, import.meta.url));

export async function main(argv = process.argv.slice(2), { ficha, catalogo, version, llamar = llamarModelo, entrada = process.stdin, salida = process.stdout } = {}) {
  const decir = (texto) => salida.write(`${texto}\n`);
  let turno, textos, cliente;
  try {
    const { values } = parseArgs({ args: argv, options: { cliente: { type: 'string' }, help: { type: 'boolean' }, ayuda: { type: 'boolean' } }, strict: true });
    if (values.help || values.ayuda) {
      decir(USO);
      return 0;
    }
    const datos = ficha ?? propio('empresa.json');
    textos = TEXTOS[datos.idioma] ?? TEXTOS.es;
    cliente = values.cliente ? leer(values.cliente) : clienteDePrueba(datos, textos);
    turno = crearAsistente({ ficha: datos, catalogo: catalogo ?? propio('catalogo.json'), version: version ?? propio('version.json'), llamar });
  } catch (error) {
    decir(`Error: ${error.message}\n\n${USO}`);
    return 2;
  }
  const historial = [];
  let estado = null;
  const pedir = () => salida.write(`\n${textos.quien}> `);
  decir(textos.inicio);
  pedir();
  for await (const mensaje of createInterface({ input: entrada })) {
    if (['salir', 'exit'].includes(mensaje.trim().toLowerCase())) break;
    const r = await turno({ mensaje, historial, estado, cliente });
    estado = r.estado;
    historial.push({ de: 'cliente', texto: mensaje }, ...r.burbujas.map((texto) => ({ de: 'asistente', texto })));
    for (const burbuja of r.burbujas) decir(`\n${burbuja}`);
    for (const evento of r.eventos) decir(`[${textos.evento}] ${JSON.stringify(evento)}`);
    const m = r.medicion;
    decir(`[${m.ms} ms · ${m.llamadas} ${textos.llamadas} · ${m.modelo} · US$ ${m.costo}${m.textoSeguro ? ` · ${textos.seguro}` : ''}${m.guards.length ? ` · ${m.guards.map((g) => g.nombre).join(', ')}` : ''}]`);
    pedir();
  }
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main();
