# Noche de caos
Arcade de fiesta para móviles, sin instalación ni cuentas. El primer juego, **Boca Cerrada**, incluye 430 cartas originales (tres prohibidas por carta), variaciones absurdas y clasificación individual.

[Jugar](https://serxooooo.github.io/noche-de-caos/) · [Contexto completo para asistentes (AGENTS.md)](AGENTS.md)

## Juegos en sala
Primero se crea la sala y, dentro, el anfitrión elige **Boca Cerrada** o **El Impostor**. Al terminar puede volver a la sala de espera y cambiar de juego sin que nadie tenga que volver a entrar.

**El Impostor** (3–8 jugadores en sala, 3–10 en un solo móvil): todos ven la palabra secreta menos el impostor. Se configura: 1 o 2 impostores (2 desde cinco jugadores), si el impostor ve la categoría, categorías, palabras propias y si se vota en el móvil. Por defecto la app solo guía: reparte los roles y, tras cada vuelta de pistas, el grupo elige otra vuelta o descubrir al impostor. Con votación en el móvil hay además rondas, tiempo de debate, puntos y última oportunidad. Cada persona ve su rol y vota en su móvil. Reglas y puntos en `supabase/functions/ndc-rooms-v1/impostor.mjs`, que usan tanto las salas como el modo de un móvil; palabras y panel de ajustes en `impostor-shared.js`.

## Jugar a Boca Cerrada
1. El anfitrión abre la web, pulsa **Crear sala** y escribe su nombre.
2. Los demás escanean el QR de la sala o entran con su código de seis caracteres y su nombre. Admite 2–8 jugadores.
3. El anfitrión elige duración, rondas, caos, paquetes, palabras propias, vigilante opcional y modo de respuesta. Las salas nuevas sugieren vigilante y Caos. El paquete opcional **Sin filtro 🔞** incluye humor adulto y palabras picantes; permanece desactivado por defecto. Pulsa **Empezar**, revisa la guía y confirma.
4. Con vigilante (mínimo 3 jugadores), explicador y vigilante ven la palabra y las prohibidas. Los demás ven únicamente el reto público (mímica, tarareo, baile, sonidos, etc.) y adivinan. El vigilante toca directamente el nombre del acertante, pasa la carta o sanciona una falta (−1 al explicador, puede quedar en negativo). Sin vigilante, el explicador conserva sus controles originales. En modo pulsador, el servidor acepta al primero que pulse y el jugador responde en voz alta. Todos rotan por los roles de forma equilibrada. El anfitrión controla pausas, turnos y correcciones.
5. Al acabar, todos ven el marcador. Se puede recuperar la sesión en el mismo navegador. Las salas caducan a las 12 horas.

También existe el modo local, con un único móvil, sin conexión al servidor. En ambos modos quien explica y quien acierta suman un punto (dos en cartas dobles), y todos tienen el mismo número de turnos.

## Arquitectura y mantenimiento
- Frontend estático HTML/CSS/JavaScript en GitHub Pages (`main`, raíz del repositorio), sin build ni dependencias externas.
- `game.js`: menú y motor local; `cards.js`: mazos; `online.js`: interfaz de salas; `qr-room.js`: QR generado localmente; `online-config.js`: URL y clave **publicable** de Supabase. Los tokens individuales permanecen en el navegador.
- El modo online usa una función Edge `ndc-rooms-v1` y exclusivamente la tabla `public.ndc_rooms_v1` del proyecto Pulso. RLS bloquea acceso directo desde clientes; la función verifica tokens aleatorios individuales, permisos y versiones de estado. Las cartas se ocultan a quienes adivinan; el vigilante puede verlas solo durante su turno. Los retos se publican sin revelar palabras ni prohibidas. Sin secretos administrativos en el frontend.
- Actualización automática por consultas periódicas aproximadamente cada segundo mientras hay partida activa. Requiere internet; no necesita ChatGPT.
- Para añadir otro juego, registra una entrada en `games` (`game.js`) y crea un motor independiente. El modo online puede evolucionar con funciones/tablas separadas por juego.

## Migrar o desplegar de nuevo
1. Copia el repositorio en otro alojamiento estático.
2. En un proyecto Supabase propio, ejecuta `supabase/schema.sql`. Despliega los archivos de `supabase/functions/ndc-rooms-v1/` con `supabase functions deploy ndc-rooms-v1 --no-verify-jwt` (la función autentica por token de sala; no depende de Supabase Auth).
3. Cambia `allowedOrigin` y la clave publicable en `index.ts`; actualiza `online-config.js`, el enlace de compartir de `game.js` y `qr.png`. Actualiza también la URL base de invitación en `online.js`; el QR de sala usa esa URL.
4. Nunca publiques una clave `service_role`; llega al entorno de la función desde Supabase.

## Pruebas
`node --test tests/impostor.test.mjs` (reglas, secreto del rol, votos, empates, dos impostores y cambio de juego).

`node --test tests/online.test.mjs` (motor, permisos, concurrencia, reloj, rotación, límites y privacidad).

`NDC_LIVE_TEST=1 node tests/live-room.test.mjs` (backend real: una sala desechable y cinco clientes independientes; la cierra al finalizar). Ejecutar desde la raíz con Node 22+.

`NDC_LIVE_TEST=1 node tests/live-referee.test.mjs` (cinco sesiones reales, rotación, permisos, sanciones, retos públicos, pulsadores y clasificación compartida; cierre automático de la sala).

`node --test tests/cards.test.mjs` (430 cartas únicas, tres prohibidas, compatibilidad del mazo completo con el motor, paquete adulto opcional).

## Toda la noche: Bingo musical y Teléfono dibujado

- **Bingo musical:** el anfitrión pega la lista de canciones y cada móvil recibe un cartón numerado. Se marca a mano o solo, a través de ListenBrainz (gratis). Se puede seguir jugando a otros juegos mientras tanto.
- **Teléfono dibujado:** escribe, dibuja, adivina y mirad cómo se deforma (3 a 12 jugadores).
- Si cierras la web, abre de nuevo el enlace de la sala y recuperas tu sitio. Si cambias de móvil, el anfitrión te da un QR con el botón 📲.
