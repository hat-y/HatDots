import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { armarPrompt } from './prompt.mjs';
import { validarFicha, validarCatalogo } from './ficha.mjs';
import { ESQUEMA, prepararTurno, mensajesDelModelo, nuevaMedicion, evaluarIntento, respuestaSegura } from './turno.mjs';

async function cargarSistema(ficha, version) {
  if (!version.prompt) return armarPrompt(ficha);
  const ruta = resolve(fileURLToPath(new URL('.', import.meta.url)), version.prompt);
  return (await import(pathToFileURL(ruta).href)).armarPrompt(ficha);
}

export function crearAsistente({ ficha, catalogo, version, llamar, ahora }) {
  const errores = [...validarFicha(ficha), ...validarCatalogo(catalogo)];
  if (errores.length) throw new Error(`Datos inválidos:\n${errores.join('\n')}`);

  return async function turno({ mensaje, historial, estado, cliente }) {
    const inicio = Date.now();
    const fecha = typeof ahora === 'function' ? ahora() : ahora ?? new Date();
    const contexto = prepararTurno({ ficha, catalogo, mensaje, historial, estado, cliente, ahora: fecha });
    const medicion = nuevaMedicion(version.modelo);
    const terminar = ({ burbujas, estado: nuevo, eventos }) => ({ burbujas, estado: nuevo, eventos, medicion: { ...medicion, ms: Date.now() - inicio } });

    let sistema;
    try {
      sistema = await cargarSistema(ficha, version);
    } catch (error) {
      medicion.guards.push({ nombre: 'prompt', motivo: String(error?.message ?? error) });
    }
    let fallas = [];
    let aceptable = null;
    for (const modelo of sistema && contexto.mensaje ? [version.modelo, version.respaldo] : []) {
      medicion.respaldo = medicion.llamadas > 0;
      medicion.modelo = modelo;
      const revision = await evaluarIntento({
        ficha, catalogo, sistema, contexto, medicion,
        obtener: () => llamar({ modelo, mensajes: mensajesDelModelo(sistema, contexto, fallas), esquema: ESQUEMA, razonamiento: version.razonamiento, limiteMs: version.limiteMs })
      });
      if (revision.ok) return terminar(revision);
      fallas = revision.fallas;
      aceptable = revision.aceptable ?? aceptable;
    }
    if (aceptable) return terminar(aceptable);
    medicion.textoSeguro = true;
    return terminar(respuestaSegura({ ficha, catalogo, contexto }));
  };
}
