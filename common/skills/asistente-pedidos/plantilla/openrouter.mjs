export const URL_OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions';

export function cuerpoOpenRouter({ modelo, mensajes, esquema, razonamiento }) {
  return {
    model: modelo,
    messages: mensajes,
    ...(esquema ? { response_format: { type: 'json_schema', json_schema: { name: 'turno', strict: true, schema: esquema } } } : {}),
    ...(razonamiento ? { reasoning: { effort: razonamiento } } : {}),
    usage: { include: true }
  };
}

export function leerOpenRouter(respuesta) {
  const contenido = respuesta?.choices?.[0]?.message?.content;
  const texto = Array.isArray(contenido) ? contenido.map((p) => p?.text ?? '').join('') : contenido;
  if (typeof texto !== 'string' || !texto.trim()) throw new Error('la respuesta llegó sin contenido');
  const uso = respuesta.usage ?? {};
  return { texto, tokens: { entrada: uso.prompt_tokens ?? 0, salida: uso.completion_tokens ?? 0, cache: uso.prompt_tokens_details?.cached_tokens ?? 0 }, costo: uso.cost ?? 0 };
}

export function pedidoDeLectura(modelo, { audio, foto }) {
  const consigna = audio
    ? 'Transcribir literalmente esta nota de voz de un cliente que hace un pedido. Solo la transcripción. Si no hay voz o no se entiende, responder exactamente ILEGIBLE.'
    : 'Foto que manda un cliente para hacer un pedido. Pasar a texto los productos, presentaciones y cantidades que se leen, sin inventar. Si no se lee nada útil, responder exactamente ILEGIBLE.';
  const formato = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' }[String(audio?.mime ?? '').split(';')[0]] ?? 'ogg';
  const archivo = audio
    ? { type: 'input_audio', input_audio: { data: audio.data, format: formato } }
    : { type: 'image_url', image_url: { url: `data:${foto.mime || 'image/jpeg'};base64,${foto.data}` } };
  return cuerpoOpenRouter({ modelo, mensajes: [{ role: 'user', content: [{ type: 'text', text: consigna }, archivo] }] });
}
