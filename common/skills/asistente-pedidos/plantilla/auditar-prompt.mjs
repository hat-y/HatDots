#!/usr/bin/env node
// Auditoría de un prompt que ya existe, de cualquier proyecto: node auditar-prompt.mjs <archivo...>
// Pasale todo lo que lee el modelo (prompt, bloques, herramientas). Marca candidatos: las contradicciones las confirma una persona leyendo.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { frases, palabras, raiz } from './texto.mjs';

const LINEA_LARGA = 400;
const SECCION = /<([a-z_]+)(?:\s[^>]*)?>\n([\s\S]*?)\n<\/\1>/g;
const CONECTORES = new Set('de la el los las un una y o a en con sin por para que se lo le es si no al del su sus como mas solo cuando'.split(' '));

const nucleo = (frase) => new Set(palabras(frase).filter((p) => !CONECTORES.has(p)).map(raiz));
const dicenLoMismo = (a, b) => {
  const menor = Math.min(a.size, b.size);
  return menor >= 5 && [...a].filter((p) => b.has(p)).length / menor >= 0.8;
};
const corta = (t) => (t.length > 110 ? `${t.slice(0, 110)}…` : t);

export function auditar(textos) {
  const secciones = [];
  const hallazgos = [];
  const marcar = (nombre, motivo) => hallazgos.push({ nombre, motivo });
  for (const { nombre, texto } of textos) {
    const propias = [...texto.matchAll(SECCION)].map(([, seccion, cuerpo]) => ({ archivo: nombre, seccion, cuerpo, caracteres: cuerpo.length }));
    secciones.push(...(propias.length ? propias : [{ archivo: nombre, seccion: '', cuerpo: texto, caracteres: texto.length }]));
    const suelto = propias.length ? texto.replace(SECCION, '\n').split('\n').map((l) => l.trim()).filter(Boolean) : [];
    for (const linea of suelto) marcar('fuera_de_seccion', `${nombre}: ${corta(linea)}`);
  }
  const existentes = new Set(secciones.map((s) => s.seccion));
  const reglas = [];
  const ausentes = new Map();
  for (const s of secciones) {
    const lugar = s.seccion ? `${s.archivo} <${s.seccion}>` : s.archivo;
    const lineas = s.cuerpo.split('\n');
    lineas.forEach((linea, i) => {
      if (linea.length > LINEA_LARGA) marcar('linea_larga', `${lugar}: ${linea.length} caracteres: ${corta(linea)}`);
      if (/:\s*$/.test(linea) && !lineas.slice(i + 1).some((l) => l.trim())) marcar('lista_vacia', `${lugar}: ${corta(linea)}`);
    });
    for (const [, citada] of s.cuerpo.matchAll(/<([a-z]+_[a-z_]+)>/g)) if (!existentes.has(citada)) ausentes.set(citada, (ausentes.get(citada) ?? new Set()).add(lugar));
    for (const frase of frases(s.cuerpo)) reglas.push({ lugar, frase, palabras: nucleo(frase) });
  }
  for (const [citada, lugares] of ausentes) marcar('seccion_inexistente', `<${citada}> no está en lo auditado y la citan: ${[...lugares].join(', ')}`);
  reglas.forEach((a, i) => {
    for (const b of reglas.slice(i + 1)) if (a.lugar !== b.lugar && dicenLoMismo(a.palabras, b.palabras)) marcar('regla_repetida', `${a.lugar} y ${b.lugar}: «${corta(a.frase)}» / «${corta(b.frase)}»`);
  });
  return { secciones: secciones.map(({ archivo, seccion, caracteres }) => ({ archivo, seccion, caracteres })), hallazgos };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const archivos = process.argv.slice(2);
  if (!archivos.length) { console.error('Uso: node auditar-prompt.mjs <archivo...>'); process.exit(1); }
  const { secciones, hallazgos } = auditar(archivos.map((a) => ({ nombre: basename(a), texto: readFileSync(a, 'utf8') })));
  for (const s of secciones) console.log(`${s.archivo}${s.seccion ? ` <${s.seccion}>` : ''}`.padEnd(60), s.caracteres);
  console.log('total'.padEnd(60), secciones.reduce((n, s) => n + s.caracteres, 0), '\n');
  for (const h of hallazgos) console.log(`[${h.nombre}] ${h.motivo}`);
  console.log(`\n${hallazgos.length} candidatos. Confirmá cada uno leyendo los dos textos.`);
}
