---
name: asistente-pedidos
description: "Trigger: asistente de WhatsApp, bot de pedidos, agente de ventas, demo de asistente, order assistant, prompt de n8n, auditar prompt, achicar prompt. Crea, audita y mide asistentes de pedidos."
license: Apache-2.0
metadata:
  author: "facusbrr"
  version: "1.1"
---

# Asistente de pedidos

## Activation Contract

Úsala para crear, corregir, auditar o comparar un asistente que toma pedidos por WhatsApp o web, con n8n y un modelo. No la uses para bots sin pedidos ni para flujos de n8n sin conversación.

## Hard Rules

- El agente entiende, razona y escribe. El código busca, calcula, valida y crea o cancela.
- Una sola llamada al modelo por mensaje de texto. Agregar otra exige medir que mejora los aciertos y que la demora sigue en objetivo.
- El prompt va en XML, con 4.000 caracteres como máximo y cada regla en un solo lugar. Sin frases modelo.
- Un error se corrige primero en código o en los datos. El prompt cambia solo si el problema es de comprensión o de voz.
- Los datos de la empresa salen de la ficha. Lo que no está ahí, el asistente no lo afirma.
- Nada se publica sin medir, ni si sale peor que lo publicado. Publicar necesita el permiso del usuario.
- Cada error real se vuelve un caso permanente antes de corregirlo.
- Nunca silencio: si algo falla, modelo de respaldo, texto seguro o una persona.

## Decision Gates

| Situación | Qué hacer |
|---|---|
| Empieza una demo | Pasos 1 a 7 |
| Contesta mal | Escribir el caso, verlo fallar, corregir, medir |
| Hay un prompt hecho y se pide achicarlo o revisarlo | `references/auditar.md`, sin copiar la plantilla |
| Dos modelos o prompts en duda | A/B con las mismas conversaciones y juez ciego |
| Tarda | Leer la sección de demora en `medir.md` antes de cambiar el modelo |
| Falta un dato de la empresa | Preguntarlo junto con los demás; mientras tanto, lo responde una persona |

## Execution Steps

1. Lee `references/ficha.md`, investiga la web de la empresa y pregunta en una sola tanda lo que falte.
2. Copia `plantilla/` al proyecto, sin `banco/resultados/` ni `banco/aprendizajes.jsonl` (son corridas ajenas), y completa `empresa.json` y `catalogo.json`.
3. Ajusta el prompt con `references/prompt.md` y `references/voz.md`. Corre `npm test` (genera antes el flujo) y conversa con `npm run chat`.
4. Ajusta reglas y guards con `references/guards.md`: una trampa y una respuesta buena por guard.
5. Mide la línea de base con `npm run banco -- --reps 3`, siguiendo `references/medir.md`.
6. Cambia una cosa, compara, anota la decisión. Repite hasta cumplir el objetivo.
7. Genera el flujo con `npm run n8n` y revísalo con `references/n8n.md`. Con permiso, publica y repite unas conversaciones en vivo.

Antes de diseñar algo que no esté en la plantilla, busca el tema en `references/errores.md`.

## Output Contract

Entrega: cómo probar (`npm run chat`, con `-- --cliente archivo.json` para otro tipo de cliente; si se publicó, el enlace), tabla de aciertos, demora y costo contra la versión anterior, casos que fallan, datos que faltan de la empresa y cómo volver atrás.

## References

- `references/ficha.md`: qué averiguar de la empresa.
- `references/prompt.md`: cómo se escribe y se achica el prompt.
- `references/auditar.md`: revisar y achicar el prompt de un asistente que ya existe.
- `references/voz.md`: voz por país y repeticiones.
- `references/guards.md`: qué decide el código y qué se frena.
- `references/n8n.md`: orden del flujo.
- `references/medir.md`: pruebas, A/B, juez, demora y aprendizaje.
- `references/errores.md`: errores ya pagados y su solución.
- `references/aprendizajes.md`: lo que ya se probó y qué se decidió.
