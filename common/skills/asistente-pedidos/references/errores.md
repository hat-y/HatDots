# Errores ya pagados

De proyectos reales. Lee la fila antes de diseñar algo parecido.

| Qué pasó | Por qué | Qué hacer desde el principio |
|---|---|---|
| El prompt llegó a unos 86.000 caracteres con 30 contradicciones | Cada error sumaba una regla | Tope, una regla por lugar y corregir primero en código |
| El bot contestaba siempre igual | El código respondía con textos fijos un tercio de los mensajes | El agente escribe; el código controla |
| Pasó a tardar el doble | Se agregaron un redactor y un revisor después | Buscar antes y llamar una sola vez |
| Una buena respuesta desaparecía | Un filtro la borraba después | Medir cuántas frena cada guard |
| Preguntaba lo que ya le habían dicho | No recibía el pedido abierto ni el historial | Pasárselos en cada mensaje |
| «500 de…» un producto poco común se perdía | El producto no se encontraba y se descartaba la cantidad | Conservar lo pedido y preguntar solo lo que falta |
| Decía que sumó 5 y el listado seguía igual | El código pisaba la cuenta correcta del agente | Una sola fuente del pedido; comparar texto y estado |
| «Súmele 5 pues» no sumaba | La regla no toleraba muletillas del país | Probar con habla real, no con frases limpias |
| «Para Norte» no encontraba «Sede Norte» | Comparación exacta | Buscar por partes del nombre y preguntar si hay dos |
| Un cambio después de confirmar creaba otro pedido | No se distinguía pedido abierto de confirmado | Estado explícito y casos de cambio posterior |
| Se confirmaba con «sí, pero…» | Se miraba solo el «sí» | Sin condiciones, sin preguntas y sin cambios en el mismo mensaje |
| Las cajas se multiplicaban mal | La cuenta la hacía el modelo | La cuenta la hace el código |
| «Sí, confirmo» por audio no contaba | El audio seguía otro camino | Pasar a texto y usar el mismo flujo |
| Prometía una persona y nadie se enteraba | Lo decía el texto, sin aviso | Decirlo solo si el sistema avisó |
| El bot quedaba mudo cuando el equipo devolvía el chat | No se reactivaba | Caso de ida y vuelta entre persona y bot |
| A un paciente le repetía «¿registra su farmacia?» | Nadie pensó en quién no puede comprar | Completar `noAtiende` en la ficha |
| Afirmó una atención que dependía de un convenio | Se tomó un dato general como propio | Afirmar solo lo confirmado |
| La respuesta llegaba cortada | Pensar consumió el límite de salida | Dejar margen y tratar el corte como falla |
| Menos razonamiento no aceleró y bajó los aciertos | Se copió el ajuste de otro proyecto | Medir cada ajuste en cada modelo |
| Pruebas que fallaban con respuestas correctas | Exigían palabras exactas | Controlar el pedido, no la frase |
| Negó un pedido que acababa de crear («su cuenta no está registrada») | El prompt exigía registro aunque la ficha no | Cada regla del prompt sigue a la ficha; un guard frena la negación |
| Pedidos sin dirección de entrega | Sin registro no hay sucursales y nadie la pedía | Se pide, y sin ella no se crea |
| Cada pedido avisaba a una persona | «El equipo confirma el costo del envío» contaba como derivación | El costo y el día llegan con el pedido |
| Silenciar el bot al pedir una persona dejaba al cliente sin respuesta | Se confundió avisar con tomar el chat | Se avisa y sigue contestando hasta que alguien tome el chat |
| «I'm a private…» no se frenaba y «we are buying» sí | El guard era de otro idioma | Probar los guards con habla real del idioma |
| Banco en verde con una respuesta falsa | Nadie leyó las conversaciones aprobadas | Leer al menos cinco que pasaron |
| Dos demos en el mismo n8n se pisaban | Mismo camino de webhook | El camino sale del nombre de la empresa |
| Achicar las herramientas rompió pasos que andaban | Salían bien porque el modelo repetía un dato por costumbre | Lo que el código ya sabe lo completa el código, no el modelo |
| Preguntaba bien y al cliente le llegaba otra pregunta | Un guard pensado para un flujo actuaba en otro | Comparar lo que escribió el agente con lo que salió, antes de tocar el prompt |
| Preguntaba «¿E14 o E15?», un código interno | Sin sede elegida, el buscador empataba entre las variantes de todas | Pedir primero el dato que define la variante |
| El prompt pedía preguntar y el buscador ya había elegido | Un sistema de atrás resolvía el nombre genérico | Que la empresa decida el criterio y aplicarlo en todos los caminos |
| Un caso fallaba en el mensaje 3 y el arreglo no servía | La falla estaba en los mensajes de preparación, que nadie controla | Leer la conversación entera antes de buscar la causa |
| Un arreglo pasó las pruebas y el banco, y rompió «premium» | Nadie probó los nombres que usa el cliente | Una revisión aparte que intente romperlo antes de publicar |
| Le llegaron al cliente las notas internas del modelo, en inglés | El modelo mezcló su razonamiento con la respuesta | Un guard que las corte, probado contra todas las respuestas grabadas. Si el pedido ya se cargó, se saca solo la nota |
| «Quiero nafta, no eco» elegía la Eco | El código buscaba la palabra suelta | Elegir solo con una respuesta directa; ante la duda, preguntar |
| Una consulta extra para aclarar un nombre perdía el precio | Reemplazaba la primera respuesta | La consulta extra solo mira; si no hay nada que aclarar, vale la primera |
| El pedido quedó registrado sin número y el bot dijo «¿me repite?» | El guard solo reconocía el caso con número | Probar cada estado que devuelve el alta, no solo el bueno |
| Una consulta se repetía sin fin y el cliente quedaba sin respuesta | Dos reconsultas se devolvían el pedido original y perdían lo ya mirado | Un tope total de consultas por mensaje que ninguna rama pueda borrar, y miles de cadenas al azar para buscar vueltas |
