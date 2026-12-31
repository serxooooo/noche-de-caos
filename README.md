# Noche de caos
Arcade para fiestas, sin instalación ni cuentas. El primer juego, **Boca Cerrada**, incluye 300 cartas originales, variaciones y puntuación individual.

[Jugar](https://serxooooo.github.io/noche-de-caos/)

## Desarrollo
Aplicación estática HTML/CSS/JavaScript, sin dependencias ni API. Abre index.html o sirve la raíz del repositorio con cualquier servidor estático. Para incorporar otro juego, registra una entrada en games (game.js), añade su motor y conecta su acción en el menú. El estado de Boca Cerrada utiliza claves localStorage propias. Mantén los motores futuros separados.

## Reglas
2–8 jugadores en un dispositivo, pasándolo por turnos. El jugador activo describe. Los demás responden verbalmente. El activo registra quién acertó; ambos reciben puntos. Se puede pausar, guardar y reanudar. Las cartas se barajan, se agotan antes de repetir y cada partida tiene igual número de turnos por jugador.

## Alojamiento
GitHub Pages, rama main, carpeta raíz. Para migrar a otro alojamiento estático, copia el contenido de este repositorio y actualiza la URL de compartir y el archivo qr.png con la nueva dirección.
