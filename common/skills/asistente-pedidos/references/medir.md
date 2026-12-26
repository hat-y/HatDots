# Medir

## Contenido

- Objetivos
- Ciclo
- Casos
- A/B y juez
- Demora
- Aprender

## Objetivos

| Qué | Objetivo |
|---|---|
| Casos críticos | Ningún error de pedido o de atención, en ninguna repetición. Un detalle de estilo se tolera en 1 de cada 3 |
| Detalles de estilo | Se cuentan aparte y se bajan de a poco |
| Resto | Al menos 2 de cada 3 repeticiones |
| Demora normal | 3 s |
| Demora de los lentos (p90) | 6 s |
| Llamadas por mensaje de texto | 1 |
| Texto seguro | Lo más cerca de 0; si sube, buscar qué guard frena |

Son puntos de partida. Mide también **en vivo**: el banco no incluye la red ni los sistemas del cliente. En un proyecto real, 3,6 s de banco fueron entre 4 y 8 en vivo.

## Ciclo

Los modelos necesitan `OPENROUTER_API_KEY` en el entorno; nunca la imprimas ni la guardes en el proyecto.

```
npm run banco -- --reps 3 --nota "línea de base"
npm run banco -- --version version.json --version nueva.json --reps 3 --juez --nota "qué cambia y qué se espera"
node banco/registro.mjs decidir <id> publicar|descartar|seguir "motivo"
```

1. Mide antes de tocar nada.
2. Cambia **una sola cosa**. Con dos, no se sabe cuál sirvió.
3. Mira **qué** falla, no solo cuánto: dos versiones con los mismos aciertos pueden diferir en que una repite una frase y la otra carga mal un pedido.
4. Repite: con una corrida, la diferencia puede ser azar. Usa 3 repeticiones para decidir y más de 10 en un caso que a veces falla.
5. Si algo falla, prueba lo mismo en la versión publicada antes de culpar al cambio.
6. Una corrida cortada no cuenta como aprobada.
7. Si cambias algo después de la corrida que pasó, esa corrida ya no vale.
8. No cambies lo publicado en prueba mientras corre: mezcla dos versiones.

## Leer lo que pasó

Lee también las fallas que la corrida trata como ruido: una de ellas puede ser grave aunque pase una vez.

Un banco en verde no alcanza: los casos miran el pedido y los eventos, casi nunca lo que se dijo. Antes de confiar, abre el informe (`node banco/informe.mjs --abrir`) y lee al menos cinco conversaciones **que pasaron**.

En la primera demo de otro rubro pasó todo (25/25 críticos) y, a un taller sin cuenta, el asistente le contestó que el pedido no estaba confirmado porque su cuenta no estaba registrada, en el mismo turno en que lo creó.

## Casos

- `casosComunes` genera conversaciones con la ficha y el catálogo.
- `banco/propios/` guarda los errores reales de la empresa. No se borran.
- Se controla el **pedido final**, no las palabras. Un caso que exige una frase falla con respuestas correctas.
- Cada regla necesita también el caso contrario: cuándo **no** debe actuar.

## A/B y juez

- Mismas conversaciones, versiones intercaladas.
- Los aciertos los decide el código. El juez opina solo sobre naturalidad, amabilidad, repetición y claridad.
- El juez no sabe qué versión lee y responde dos veces con el orden cambiado. Si se contradice, es empate.
- Usa un juez de otra marca que los modelos comparados.
- Controla al juez: elige a ciegas unas 20 conversaciones en el informe y compáralas con su elección. Si no coincide contigo, su voto no decide.

Gana la versión que no empeora ningún caso crítico. Entre esas, calidad, demora y costo, en ese orden, salvo que el usuario diga otra cosa.

## Demora

Revisa en este orden:

1. **Llamadas al modelo.** Es lo que más pesa: junta en una lo que se pueda.
2. **Trabajo en paralelo.** Lo que no depende de otra cosa no espera.
3. **Largo de la salida.** Pide solo los campos que el código usa.
4. **Parte fija primero**, para que el proveedor la reutilice.
5. **Espera corta y respaldo**, para que un proveedor lento no arruine el mensaje.
6. **Modelo y razonamiento**, siempre con A/B.
7. **Sistemas externos.** Guarda en segundo plano lo que el cliente no necesita ver.

Las notas de voz y las fotos llevan una llamada más. Mídelas aparte.

## Aprender

`aprendizajes.jsonl` guarda qué se cambió, qué se esperaba, qué pasó y qué se decidió, **también lo que no sirvió**. Léelo antes de proponer un cambio, para no pagar dos veces la misma prueba.

Al cerrar una demo, pasa a la skill lo que sirva para cualquier empresa: un caso común, un guard o una línea en `errores.md`. Lo propio de la empresa queda en su proyecto.
