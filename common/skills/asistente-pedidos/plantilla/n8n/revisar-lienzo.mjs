const NOTA = 'n8n-nodes-base.stickyNote';
const LADO = 100;
const NOMBRE_POR_DEFECTO = /^(webhook|code|http request|if|switch|merge|set|edit fields|respond to webhook|no operation.*)\s*\d*$/i;
const SECRETO = /sk-[\w-]{16,}|Bearer\s+[\w.-]{16,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|"name":"[^"]*(authorization|secret|token|api-?key|password)[^"]*","value":"(?!=)[^"]+"|"(apiKey|secret|token|password)":"(?!=)[^"]+"/i;

const caja = (n) => ({ x: n.position[0], y: n.position[1], w: n.type === NOTA ? n.parameters.width : LADO, h: n.type === NOTA ? n.parameters.height : LADO });
const seCruzan = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const contiene = (a, b) => b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;

export function revisarLienzo({ nodes, connections }) {
  const problemas = [];
  const nodos = nodes.filter((n) => n.type !== NOTA);
  const notas = nodes.filter((n) => n.type === NOTA);
  for (const n of nodes) if (n.position.some((v) => v % 16 !== 0)) problemas.push(`${n.name}: fuera de la grilla de 16`);
  for (const grupo of [nodos, notas]) {
    grupo.forEach((a, i) => grupo.slice(i + 1).forEach((b) => { if (seCruzan(caja(a), caja(b))) problemas.push(`${a.name}: se superpone con ${b.name}`); }));
  }
  for (const nota of notas) {
    const [titulo, explicacion] = nota.parameters.content.split('\n');
    if (!/^## \d+\. \S/.test(titulo) || !explicacion?.trim()) problemas.push(`${nota.name}: nota sin explicación o sin título «## N. …»`);
  }
  const conectados = new Set();
  for (const [origen, tipos] of Object.entries(connections)) {
    for (const [tipo, salidas] of Object.entries(tipos)) {
      for (const destino of salidas.flat()) {
        conectados.add(origen).add(destino.node);
        const desde = nodos.find((n) => n.name === origen);
        const hasta = nodos.find((n) => n.name === destino.node);
        if (!desde || !hasta) problemas.push(`${origen} → ${destino.node}: conexión a un nodo que no existe`);
        else if (tipo === 'main' && hasta.position[0] <= desde.position[0]) problemas.push(`${origen} → ${destino.node}: la conexión va hacia atrás`);
      }
    }
  }
  for (const n of nodos) {
    if (NOMBRE_POR_DEFECTO.test(n.name)) problemas.push(`${n.name}: nombre por defecto, decir qué hace`);
    if (!notas.some((nota) => contiene(caja(nota), caja(n)))) problemas.push(`${n.name}: fuera de una nota de sección`);
    if (!conectados.has(n.name)) problemas.push(`${n.name}: desconectado`);
    if (SECRETO.test(JSON.stringify(n.parameters))) problemas.push(`${n.name}: parece haber un secreto en los parámetros`);
  }
  return problemas;
}
