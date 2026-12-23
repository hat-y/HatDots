export const medicion = (extra = {}) => ({ ms: 100, llamadas: 1, tokens: { entrada: 100, salida: 20, cache: 50 }, costo: 0.001, modelo: 'x/y', guards: [], respaldo: false, textoSeguro: false, ...extra });

/** `responder({ version, mensaje, historial, estado, cliente, llamada })` devuelve lo que cambia respecto de una respuesta vacía. */
export function crearStub(responder = () => ({})) {
  return ({ version, llamar }) => async (entrada) => {
    let llamada = null;
    try {
      llamada = await llamar({ modelo: version.modelo, mensajes: [{ role: 'user', content: entrada.mensaje }], esquema: {}, limiteMs: 1000 });
    } catch {
      return { burbujas: ['Perdón, repetí el pedido en un momento'], estado: entrada.estado, eventos: [], medicion: medicion({ textoSeguro: true, costo: 0 }) };
    }
    return { burbujas: [`Anotado ${entrada.historial.length}`], estado: { lineas: [] }, eventos: [], medicion: medicion(), ...responder({ ...entrada, version, llamada }) };
  };
}

export const llamarOk = async () => ({ texto: '{}', tokens: { entrada: 100, salida: 20, cache: 50 }, costo: 0.001 });

export const caso = (id, extra = {}) => ({
  id, title: `Caso ${id}`, group: 'pedido', critico: false,
  cliente: { nombre: 'Ana', telefono: '+5491100000000', institucion: 'Kiosco', sedes: [] },
  turnos: [{ cliente: 'hola', aserciones: [{ tipo: 'contiene', patron: 'Anotado' }] }],
  ...extra
});

export const version = (nombre, extra = {}) => ({ nombre, modelo: `proveedor/${nombre}`, respaldo: 'otro/respaldo', limiteMs: 1000, ...extra });
