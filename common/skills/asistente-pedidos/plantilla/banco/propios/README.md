# Casos propios de la empresa

Cada error real se convierte en un caso aquí, en un archivo `*.json` (un caso o una lista). Los `id` no pueden repetirse.

```json
{
  "id": "PROPIO-001",
  "title": "Qué pasó, en una línea",
  "group": "cambios",
  "critico": true,
  "cliente": { "nombre": "Ana", "telefono": "+10000000000", "institucion": "Comercio", "sedes": [] },
  "turnos": [
    { "cliente": "mandame 2 de lo de siempre", "aserciones": [{ "tipo": "pedido_creado", "valor": false }] }
  ]
}
```

Tipos: `contiene` y `no_contiene` (`patron`, `flags`), `pedido` (`lineas`), `pedido_creado` (`lineas`, `retiro`, `direccion` como patrón, o `valor: false`), `pedido_cancelado`, `persona`, `max_burbujas` (`max`), `una_pregunta`, `sin_emojis`, `trato`, `sin_repetir`, `sin_texto_seguro`. Cada línea es `{ "codigo", "cantidad", "sede"? }`.

Las reglas de burbujas, una sola pregunta, emojis, trato y no repetir se revisan en todos los turnos sin escribirlas.
