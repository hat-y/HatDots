# Flujo de n8n

Quien abre el flujo por primera vez debe entenderlo sin abrir ningún nodo. `n8n/revisar-lienzo.mjs` lo controla en los tests.

## Orden

- Secciones de izquierda a derecha: **1 Entrada · 2 Audios y fotos · 3 Preparar · 4 Agente · 5 Revisar · 6 Reintento · 7 Respuesta**.
- El camino normal va en línea recta. Los desvíos bajan y vuelven a la línea.
- Una nota por sección: título y una línea que explica qué pasa ahí.
- Los nodos del modelo, el esquema y las herramientas van debajo del agente que los usa.
- Posiciones en grilla de 16, sin nodos encimados ni líneas que vuelvan hacia atrás.

## Nombres

- Verbo y objeto: «Buscar productos», «Revisar respuesta». Nunca «Code1» ni «HTTP Request».
- Las condiciones son preguntas: «¿Hay audio?».
- Un nodo hace una cosa. Si el nombre necesita una «y», son dos.

## Código

- Los nodos de código se generan con los mismos archivos que usan las pruebas. Una regla copiada a mano se desactualiza.
- Claves solo en credenciales de n8n, nunca en parámetros.
- Cada llamada externa tiene tiempo límite y salida de error conectada.
- El webhook responde siempre, también cuando algo falla.

## Dirección del webhook

Sale del nombre de la empresa: `asistente-<nombre-en-minúsculas-y-guiones>`. Así dos demos en el mismo n8n no se pisan. Cambiar el nombre cambia la dirección.

## Publicar

1. Exporta y guarda la versión actual como respaldo.
2. Importa el flujo nuevo y conserva la dirección del webhook.
3. Prueba en vivo un pedido, un cambio, un audio y una falla, sin tocar datos reales.
4. Si algo sale mal, vuelve al respaldo antes de investigar.
