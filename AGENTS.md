# Noche de Caos — contexto para asistentes de desarrollo

Este documento permite continuar el proyecto desde GitHub con Claude, Codex u otra IA. Léelo antes de cambiar código. El propietario es Sergio. El objetivo es una colección de minijuegos de fiesta originales, rápidos, absurdos y divertidos, especialmente para 5 personas reunidas físicamente con sus propios móviles. No se necesitan cuentas ni instalaciones. Priorizar sencillez sobre complejidad: botones grandes, etiquetas claras, poca lectura y conexión mediante QR/código.

## Enlaces y servicios

- Repositorio y fuente de verdad: https://github.com/serxooooo/noche-de-caos (rama `main`).
- Web pública: https://serxooooo.github.io/noche-de-caos/ (GitHub Pages sirve la raíz de `main`, sin compilación).
- Backend Supabase: proyecto **Pulso**, identificador `zljhjwummiejkaztsaxm`, https://supabase.com/dashboard/project/zljhjwummiejkaztsaxm.
- Función del juego: `ndc-rooms-v1`, https://zljhjwummiejkaztsaxm.supabase.co/functions/v1/ndc-rooms-v1.
- Tabla exclusiva: `public.ndc_rooms_v1`. **Nunca modificar ni consultar tablas ajenas al juego**, configuración global de Pulso, políticas de otras aplicaciones, usuarios, datos fitness o datos de terceros. Pulso es un proyecto compartido por límites del plan gratuito. No crear proyectos de pago ni ampliar costes sin aprobación de Sergio.
- El juego no depende de ChatGPT, Claude ni de una suscripción de IA. Cualquier navegador moderno puede abrir la URL. Tiene modo local (un móvil) y modo online (internet).

## Archivos

| Ruta | Responsabilidad |
|---|---|
| `index.html` | Entrada de la SPA; carga los scripts en orden y añade versión de caché a los estáticos. |
| `style.css` | UI móvil, componentes comunes y estilos por rol. |
| `game.js` | Menú de juegos (`games`), motor local, configuración, render y puntuación local. |
| `cards.js` | Mazo de Boca Cerrada; `window.CARD_PACKS`, 430 cartas, 5 paquetes, 3 prohibidas cada una. |
| `online.js` | UI y cliente RPC de Boca Cerrada online, sala, configuración, tutorial, roles, marcador, reanudación. |
| `online-config.js` | Endpoint y clave **publicable** de Supabase (no es secreta; nunca incluir service_role). |
| `qr-room.js`, `QR-LICENSE.txt`, `qr.png` | Generador QR local, licencia y QR estático de la portada. |
| `supabase/schema.sql` | DDL original, únicamente tabla del juego. No ejecutar de nuevo en Pulso. |
| `supabase/functions/ndc-rooms-v1/engine.mjs` | Máquina de estados autoritativa, roles, reglas, puntuación, validación de acciones y snapshots sanitizados. |
| `supabase/functions/ndc-rooms-v1/index.ts` | Función Edge Deno, autenticación por token de sala, API REST de almacenamiento y compare-and-swap. |
| `tests/online.test.mjs` | Pruebas unitarias del motor: permisos, privacidad, carrera, relojes, rotación, sanciones. |
| `tests/cards.test.mjs` | Valida mazo completo, unicidad, prohibidas y filtrado adulto. |
| `tests/live-room.test.mjs` | Integración real con 5 clientes, modo clásico sin vigilante. |
| `tests/live-referee.test.mjs` | Integración real con 5 clientes, modo vigilante, retos, pulsadores y clasificación. |

No hay dependencias npm, framework, bundler ni servidor propio. JavaScript estático, Node 22+ para pruebas, Deno en Edge. Mantener el proyecto fácil de migrar.

## Boca Cerrada: experiencia y reglas

- El anfitrión crea sala, comparte código de 6 caracteres/QR; los invitados escriben el nombre. De 2 a 8 participantes, mínimo 3 con vigilante. El anfitrión también juega y tiene los controles administrativos.
- En las nuevas salas la UI sugiere **vigilante activado y caos 85%**; la configuración se guarda antes de comenzar. El servidor mantiene valores anteriores por compatibilidad y las salas sin vigilante siguen funcionando. Duración 30/45/60/90 s; 1–4 rondas por jugador; modo clásico, mixto o caos; respuesta en voz alta o pulsador; paquetes y tarjetas propias (`Palabra | prohibida 1, prohibida 2`).
- Con vigilante: cada turno hay 1 explicador, 1 vigilante y N−2 adivinadores. En 5 jugadores: tres adivinadores. Orden fijo de participantes, explicador `order[turn % N]`, vigilante `order[(turn + 1) % N]`. Todos desempeñan cada rol el mismo número de turnos por partida.
- Explicador y vigilante reciben la carta; adivinadores reciben **solo** el reto público y el reloj. El vigilante adjudica aciertos tocando el nombre de quien acierta, pasa carta o marca falta. Los otros roles no tienen permisos de validación (el anfitrión conserva ajuste manual de puntos).
- Acierto: +1 explicador, +1 acertante; doble carta +2 a cada uno. El vigilante no puntúa por arbitrar. Pasar / tiempo de carta agotado: 0. En modo vigilante, falta −1 al explicador (puede quedar en negativo); modo anterior mantiene penalizaciones originales solo si el modificador lo indica. Gana quien acumula más puntos; empates compartidos.
- Reto público: mímica, baile, tarareo de sonidos inventados, efectos sonoros, voces raras, restricciones, contrarreloj, doble, tiempo extra… Debe mostrarse a los adivinadores sin revelar palabra/prohibidas. Evitar retos peligrosos, contacto no consentido, presión para revelar intimidad o reproducir música protegida.
- Mazo actual: Clásico 90, Vida cotidiana 90, Fiesta 80, Absurdo 60, Sin filtro 110. 430 únicas; tres prohibidas en cartas de serie para maximizar dinamismo. `Sin filtro 🔞` es opcional, desactivado por defecto; humor adulto/picante sin que nadie tenga que hacer actos íntimos. La clave interna sigue siendo `Sin filtro` para el motor. El máximo backend es 500 cartas, incluidas personalizadas. Los nuevos juegos deberán ser fáciles de jugar y muy sociales, inspirados en juegos de fiesta pero con sus propias reglas, diseño y contenido originales.

## Protocolo online y seguridad

- El frontend llama POST JSON a la Edge Function con cabecera `apikey` publicable, `action`, `code`, `token` UUID de sesión y `requestId` UUID para deduplicación, más `payload` para acciones. `create` y `join` llevan `name`. No hay Supabase Auth; cada miembro tiene un token opaco aleatorio. Nunca enviar tokens de otros usuarios, mazo completo ni el JSON interno de la sala al cliente.
- Fases: `lobby → ready → playing ↔ paused → summary → ready/finished`; `lobby` puede reiniciar; `closed` termina. `state` normaliza reloj y vigencia. Acciones `config`, `kick`, `start`, `begin`, `buzz`, `release`, `award`, `skip`, `foul`, `pause`, `resume`, `end`, `next`, `adjust`, `lobby`, `close`. Acciones por carta incluyen `cardId` para que una acción retrasada no afecte a una carta nueva.
- `snapshot` es el contrato público (incluye `active`, `referee`, `role`, `challenge`, `cardId`, `card` visible solo por rol); autorización real siempre en `engine.mjs`, nunca solo UI. `version` en tabla permite CAS bajo concurrencia y evita doble premio; `requestId` deduplica reintentos. Reloj autoritativo en servidor, cliente calcula diferencia con `serverNow`.
- Las salas caducan a las 12 h, límite de 60 filas no caducadas, limpieza al crear otra sala. La tabla tiene RLS y sin permisos directos para `anon`/`authenticated`. La función usa `SUPABASE_SERVICE_ROLE_KEY` solo en entorno servidor. No desactivar RLS, no exponer esa clave, no habilitar acceso directo a la tabla. `verify_jwt=false` es intencionado por autenticación de sala propia; se valida clave publicable, origen y token de miembro. No es un endpoint administrativo público. El origen autorizado actual es `https://serxooooo.github.io`.
- Frontend hace polling ~1 s en juego y más lento en pestaña oculta; no confundir con WebSockets. Las pantallas pueden tardar unos segundos en sincronizarse, especialmente en segundo plano. Los tokens viven en `sessionStorage` y una copia de reanudación en `localStorage` del dispositivo. No registrar tokens en logs ni ejemplos públicos. Si el anfitrión se desconecta, puede reanudar; no hay elección automática de sustituto.

## Añadir un minijuego (siguiente paso)

1. Definir reglas originales y flujo de 5 personas. Mantener solo los controles esenciales. Probar primero un MVP local y luego online si se necesita. El menú `games` está preparado para nuevas entradas, pero los juegos todavía requieren integrar su propio flujo, no basta cambiar `available`.
2. Crear módulos separados (`<juego>-local.js`, `<juego>-online.js`, `<juego>-cards.js` según convenga) y añadirlos al HTML. Evitar variables globales, colisiones de eventos `data-act`/`data-online` y claves localStorage. Utilizar el estilo común y mantener la navegación de vuelta al índice. Conservar todas las funciones del juego anterior.
3. Para multijugador, diseñar una máquina de estados independiente. Reutilizar patrones de seguridad, QR, sesiones y UI, pero separar datos del nuevo juego con nombres `ndc_...` y función con nombre propio, si es necesario. No reutilizar cartas/roles de Boca Cerrada a la fuerza. No alterar otros datos de Pulso. Si hay un lobby común futuro, implementar compatibilidad/migración explícita de salas existentes.
4. Añadir tests de reglas, estados, permisos, carreras, desconexión y partida completa con cinco clientes. Documentar decisiones aquí y en README.

## Pruebas, publicación y verificación

1. Obtener la última rama main (`git clone`/`git pull --ff-only`); comprobar que no se pisan cambios de Sergio. Trabajar en una rama si el cambio es amplio. No sobrescribir archivos sin inspección ni hacer force push.
2. Ejecutar desde la raíz:
   ```bash
   node --test tests/online.test.mjs tests/cards.test.mjs
   node --check cards.js
   node --check game.js
   node --check online.js
   ```
3. Para probar la UI local sin backend: `python -m http.server 8000`, abrir `http://localhost:8000`. La función online prod solo acepta su origen GitHub Pages; no relajar CORS para hacer pruebas. Para pruebas online reales autorizadas, usar los scripts `NDC_LIVE_TEST=1 node tests/live-room.test.mjs` y `NDC_LIVE_TEST=1 node tests/live-referee.test.mjs` (crean y cierran una sala desechable por ejecución; no usar salas de personas reales). Comprueba clasificación y permisos, tarjeta oculta/retos públicos, penalización y rotación. Verificación UI manual en 5 pestañas independientes con nombres ficticios: crear QR, unir 4 invitados, tutorial, rol, acierto, falta, rotación, final, cerrar sala.
4. Si solo cambias frontend/mazo, **no es necesario desplegar Supabase**. Si cambias motor online o protocolo, primero mantener compatibilidad vieja/nueva y desplegar exclusivamente `ndc-rooms-v1` con los archivos del repositorio. Antes de reemplazar confirmar proyecto y versión activa, probar motor, guardar versión anterior para rollback. CLI: `supabase functions deploy ndc-rooms-v1 --project-ref zljhjwummiejkaztsaxm --no-verify-jwt` (requiere token/CLI autorizado; consultar docs vigentes). Nunca ejecutar `schema.sql` en una DB existente ni tocar credenciales.
5. Actualizar versión de scripts/estilos en `index.html` y versión de enlace de invitación en `online.js` para evitar caché antigua. Publicar `main` sin force y comprobar GitHub Pages (Actions). Abrir URL con parámetro de versión, confirmar versión de assets y probar interacción real. Si la web carga anterior, esperar despliegue y caché; no atribuirlo a Supabase sin pruebas.
6. Si migras de Github Pages, actualizar origen CORS, URL base de invitación, `online-config.js`, enlace de compartir y QR estático. Para otro proyecto Supabase, instalar solo el esquema del juego y desplegar su función con claves publicables propias. Mantener secretos fuera del repositorio. No hay costes previstos mientras se respeten límites gratuitos; comprobar límites si aumenta el uso.

## Versión 5: El Impostor dentro de la sala

- La sala tiene `game` (`boca` por defecto, también en salas antiguas) e `impSettings`. Acciones nuevas: `game`, `imp_config`, `imp_ready`, `imp_skip_ready`, `imp_open_vote`, `imp_vote`, `imp_close_vote`, `imp_guess`, `imp_skip_guess`, `imp_next`, `imp_more`, `imp_unmask`; todas las de ronda llevan `round`. Sin votación (por defecto): `imp_clues → imp_result`. Con `voting`: `imp_reveal → imp_clues → imp_voting → (imp_guess) → imp_result → finished`.
- Lógica en `supabase/functions/ndc-rooms-v1/impostor.mjs`. El navegador también la importa para el modo de un móvil. La función se despliega con **tres** archivos: `index.ts`, `engine.mjs`, `impostor.mjs`.
- Desplegar la función **antes** de publicar el frontend. Comando de pruebas: `node --test tests/online.test.mjs tests/cards.test.mjs tests/impostor.test.mjs`.

## Estado al cierre de la versión 4

- Boca Cerrada online y local implementados. Lobby por QR, cinco roles distribuidos por turno, retos públicos, marcador y tutorial; backend v3 de Edge. En la versión 3 se probó una partida completa en cinco sesiones de navegador y en 5 clientes RPC, no cinco teléfonos físicos. La v4 amplía y simplifica mazos sin necesidad de cambios de Supabase. Los tests del motor y del mazo están incluidos en el repo.
- Próxima tarea: elegir y crear un segundo minijuego. Priorizar diversión absurda, interacción cara a cara y facilidad para jugar en el móvil; no inventar integraciones de pago ni asumir requisitos todavía no acordados.

## Versión 6: Bingo musical, Teléfono dibujado y reconexión

- **Bingo** (`bingo.mjs`, `bingo-online.js`): independiente de la fase de la sala; sobrevive a `lobby` y a los cambios de juego. Acciones `bingo_start`, `bingo_mark`, `bingo_stop`. Cartón numerado por jugador (`number`); el de 6 es una rejilla 3×3 con un hueco (`-1`, `null` en el snapshot) por fila. ListenBrainz se consulta como mucho cada 8 s. Marcado manual, o automático leyendo los datos públicos de ListenBrainz (`listens` y `playing-now`, sin clave; Last.fm se descartó porque desde diciembre de 2026 exige Pro). No usa la API de Spotify: su política de desarrolladores prohíbe juegos.
- **Teléfono dibujado** (`telefono.mjs`, `telefono-online.js`): 3–12 jugadores, fases `tel_write/tel_draw/tel_guess/tel_show`, acciones `tel_submit/tel_skip/tel_next`. Dibujos como trazos vectoriales limitados.
- Sala de hasta 30. Quien llega con una partida empezada queda en `pending` (solo bingo) hasta volver a `lobby`. `reseat` (anfitrión) crea un código de un solo uso de 10 min; `claim` lo canjea y traspasa el sitio. La sesión se recupera de `localStorage` al abrir el enlace. La sala caduca 12 h después de la última actividad.
- La función se despliega con **cinco** archivos: `index.ts`, `engine.mjs`, `impostor.mjs`, `bingo.mjs`, `telefono.mjs`.
- Pruebas: `node --test tests/online.test.mjs tests/cards.test.mjs tests/impostor.test.mjs tests/bingo-telefono.test.mjs`.
