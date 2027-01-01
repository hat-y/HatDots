---
name: outbound-b2b-growth
description: "Diseña, ejecuta y audita campañas de marketing Outbound B2B orientadas a agendar reuniones comerciales (\"manzanas\"). Usala cuando el usuario pida planificar micro-campañas, elegir rubros o ICP, redactar correos en frío, secuencias de follow-up o prompts para herramientas como Pipeline o Instantly, evaluar resultados con benchmarks verificables, diseñar tests A/B o diagnosticar por qué una campaña funcionó o falló."
---

# Outbound B2B Growth

Metodología basada en evidencia para diseñar micro-campañas de prospección B2B, redactar secuencias de follow-up efectivas y auditar resultados mediante tests A/B y análisis de causa raíz para maximizar reuniones agendadas.

## When to Use

- Al planificar una nueva campaña o micro-campaña de prospección B2B (en Pipeline, Instantly, Maildoso o herramientas propias).
- Al definir segmentos (ICP), países, rubros, tamaños de empresa o decisores para ofrecer un producto (como Sellium, Arconte u otros).
- Al redactar correos en frío, secuencias de follow-up o prompts para agentes de IA salientes.
- Al evaluar métricas de una campaña, comparar resultados contra benchmarks o diseñar experimentos A/B.
- Al diagnosticar por qué una campaña no generó respuestas positivas o reuniones agendadas.

## Core Principles

- **Un solo KPI rector (North Star):** El objetivo final son reuniones calificadas agendadas (ej. en Calendly), no volumen de envíos ni tasas de apertura.
- **Fuentes verificables obligatorias:** Cada estadística, dato de mercado o benchmark citado debe indicar su fuente real y año. Si no existe una fuente verificable, indicalo explícitamente en lugar de estimar o inventar cifras.
- **Micro-campañas sobre volumen ciego:** Dividí el volumen en lotes chicos (50 a 80 leads) hiper-enfocados en un mismo rubro, cargo y dolor. Contactá 1 a 2 decisores por empresa para evitar denuncias de spam y acelerar el aprendizaje.
- **Relevancia sobre personalización superficial:** Atacá un dolor operativo concreto del rubro en lugar de usar cumplidos genéricos.
- **Human-in-the-loop en el Inbox:** La IA escala el primer contacto, pero cuando un prospecto responde (con dudas, derivaciones o interés), pausá la automatización y cerrá la reunión manualmente.

## Steps

### 1. Diseño de Micro-Campaña (Brief)

Definí exactamente 4 variables antes de redactar un solo correo:

- **Geografía y Rubro exacto:** Evitá categorías amplias (ej. "Automotriz"); bajá al sub-rubro (ej. "Distribuidoras de autopartes y neumáticos en México").
- **Tamaño y Decisor (ICP):** Rango de empleados (ej. 30 a 300) y cargo único por campaña (Dueño, Director Comercial, etc.), porque cada rol tiene un dolor distinto.
- **Fuente de leads:** Usá filtros nativos de la plataforma para validar rápido (curando manualmente la lista antes de enviar) y reservá CSV externos enriquecidos para escalar rubros ya validados.
- **Hipótesis de dolor:** Formulá en una frase por qué ese segmento necesita el producto hoy (ej. pérdida de ventas por responder lento fuera de horario).

### 2. Redacción de Secuencia de Follow-up (4 Toques)

Estructurá las secuencias y prompts de agentes en 3 a 4 toques espaciados (Día 1, Día 4, Día 9, Día 16). Mantené los primeros 3 toques en el mismo hilo (mismo asunto). El prompt del Toque 1 lo redacta la skill `outbound-prompt-playbook` (45 a 75 palabras, 0 links, cascada de triggers). Los toques 2 a 4 quedan entre 50 y 90 palabras.

- **Toque 1 (Inicial - Día 1):** Dolor concreto del rubro + dato verificable + pregunta suave de apertura. Sin vender de golpe. Si el entregable es el prompt de Pipeline o Instantly, seguí `outbound-prompt-playbook`.
- **Toque 2 (Follow-up 1 - Día 4):** Nuevo ángulo operativo (cómo funciona en la práctica y qué fricción elimina).
- **Toque 3 (Follow-up 2 - Día 9):** Reducción de riesgo (implementación llave en mano, prueba social o caso concreto) + CTA claro (video corto o link de Calendly).
- **Toque 4 (Breakup - Día 16):** Cierre breve sin presión para destrabar respuestas pendientes.

Prohibí en los prompts frases vacías como "Espero que estés bien", "¿Pudiste ver mi correo?" o "Quería hacer seguimiento".

### 3. Experimento A/B y Registro de Aprendizajes

Para cada micro-campaña, entregá una ficha de registro lista para documentar en Jira o una hoja de seguimiento:

- **ID y Fecha:** Ej. EXP-001 | AAAA-MM-DD.
- **Hipótesis:** Qué creés que va a pasar y por qué.
- **Variable única testeada:** Cambiá solo una variable entre Grupo A y Grupo B (ej. ángulo de dolor vs. ángulo técnico, o distinto CTA).
- **Métricas del embudo:** Enviados, Rebotes (%), Respuestas totales (%), Respuestas positivas (%) y Reuniones agendadas (%).
- **Veredicto y Próximo Paso:** Escalar, iterar o descartar.

### 4. Auditoría, Benchmarks y Diagnóstico de Errores

Evaluá siempre los resultados contra benchmarks B2B verificables y diagnosticá la causa raíz según dónde se rompe el embudo:

- **Rebote > 3%:** Problema de calidad de base de datos o falta de validación de correos. Pausá inmediatamente para proteger la reputación del dominio (Fuente: Built For B2B, 2025/2026).
- **Respuestas totales < 3.4%:** Problema de entregabilidad (spam/warm-up) o de relevancia del primer toque/segmento. Referencia de mercado: 3.4% a 5.8% promedio; top 10% supera 10.7% (Fuentes: Instantly 2026, Saleshandy 2026, Belkins 2025).
- **Respuestas totales altas pero Respuestas positivas < 3%:** El mensaje llega y se lee, pero la oferta no encaja con el ICP o el tono genera rechazo. Referencia saludable: 3% a 5% de respuestas positivas (Fuente: Saleshandy 2026).
- **Respuestas positivas buenas pero Reuniones < 1% de enviados:** Falla el manejo del Inbox (Human-in-the-loop), el seguimiento manual o hay fricción en el CTA/Calendly.

## Gotchas

- **No uses Open Rate como métrica de éxito:** Apple Mail Privacy Protection y filtros automáticos inflan las aperturas artificialmente. Medí solo rebotes, respuestas positivas y reuniones.
- **No cambies múltiples variables a la vez:** Si cambiás rubro, asunto y oferta juntos, nunca vas a saber qué causó la mejora o el fracaso.
- **No mezcles respuestas automáticas (Out of Office) en tus métricas:** Separá siempre respuestas totales de respuestas positivas reales antes de sacar conclusiones.
- **No escales sin warm-up:** Respetá el calentamiento de casillas y usá dominios secundarios para proteger el dominio principal de la empresa.
