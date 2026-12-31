const PACKS = {
"Clásico": `Murciélago|Noche, alas, cueva, volar, vampiro
Ascensor|Piso, subir, bajar, edificio, botón
Tostadora|Pan, desayuno, calor, cocina, quemar
Pirámide|Egipto, triángulo, faraón, desierto, tumba
Helicóptero|Volar, hélice, aire, piloto, rescate
Paraguas|Lluvia, mojar, abrir, agua, tormenta
Dentista|Dientes, muela, boca, dolor, consulta
Semáforo|Rojo, verde, calle, coches, luces
Pingüino|Hielo, Antártida, ave, frío, negro
Lavadora|Ropa, lavar, detergente, agua, tambor
Pulpo|Mar, tentáculos, ocho, tinta, animal
Cactus|Pinchos, planta, desierto, maceta, verde
Volcán|Lava, fuego, montaña, erupción, cráter
Biblioteca|Libros, leer, silencio, estudiar, estantería
Tiburón|Mar, dientes, pez, aleta, ataque
Microondas|Calentar, comida, cocina, tiempo, plato
Castillo|Rey, princesa, torre, piedra, medieval
Ajedrez|Tablero, rey, reina, piezas, jaque
Bombero|Fuego, manguera, incendio, camión, casco
Aspiradora|Polvo, limpiar, suelo, casa, ruido
Camaleón|Color, cambiar, lengua, reptil, árbol
Brújula|Norte, dirección, mapa, aguja, orientación
Bicicleta|Ruedas, pedalear, manillar, casco, sillín
Avión|Volar, aeropuerto, piloto, alas, viaje
Cremallera|Abrir, cerrar, pantalón, dientes, chaqueta
Jirafa|Cuello, alto, África, manchas, animal
Sandía|Fruta, verano, roja, semillas, verde
Guitarra|Cuerdas, música, tocar, instrumento, canción
Termómetro|Temperatura, fiebre, grados, medir, calor
Ancla|Barco, mar, hierro, fondo, puerto
Imán|Metal, atraer, nevera, pegar, magnético
Trampolín|Saltar, piscina, cama, rebote, altura
Espejo|Reflejo, cara, cristal, mirar, baño
Mermelada|Fruta, azúcar, tostada, desayuno, tarro
Canguro|Bolsa, Australia, saltar, animal, cría
Galleta|Chocolate, dulce, horno, leche, comer
Piano|Teclas, música, instrumento, tocar, negro
Satélite|Espacio, órbita, planeta, señal, antena
Detective|Pistas, misterio, investigar, caso, lupa
Paracaídas|Saltar, avión, tela, caer, aire
Candelabro|Velas, luz, fuego, metal, mesa
Linterna|Luz, pilas, oscuridad, mano, iluminar
Globo|Aire, fiesta, explotar, inflar, helio
Montaña rusa|Atracción, parque, velocidad, curvas, miedo
Cocodrilo|Reptil, dientes, río, grande, boca
Tatuaje|Tinta, piel, aguja, dibujo, permanente
Robot|Máquina, metal, inteligencia, humano, automático
Almohada|Cama, dormir, cabeza, cojín, noche
Despertador|Hora, alarma, mañana, dormir, reloj
Palomitas|Cine, maíz, mantequilla, bolsa, comer
Tornado|Viento, girar, tormenta, embudo, destrucción
Hamaca|Dormir, colgar, playa, tela, balancear
Buzón|Carta, correo, calle, puerta, envío
Escalera|Subir, bajar, peldaños, altura, piso
Sirena|Mar, cola, pez, cantar, alarma
Cúpula|Redonda, techo, edificio, esfera, cubrir
Martillo|Clavo, golpear, herramienta, madera, mano
Mapa|Lugar, camino, carretera, papel, orientación
Microscopio|Pequeño, lente, laboratorio, mirar, ciencia
Cronómetro|Tiempo, segundos, medir, reloj, carrera`,
"Vida cotidiana": `Suegra|Madre, pareja, familia, yerno, nuera
Factura|Pagar, dinero, recibo, cuenta, IVA
Reunión|Trabajo, hablar, oficina, compañeros, agenda
Mudanza|Casa, cajas, muebles, cambiar, camión
Hipoteca|Casa, préstamo, banco, dinero, pagar
Cola del supermercado|Esperar, caja, compra, gente, carrito
Lunes|Semana, domingo, trabajo, martes, despertador
Resaca|Alcohol, fiesta, cabeza, beber, dolor
Grupo familiar|WhatsApp, mensajes, parientes, móvil, chat
Cita a ciegas|Pareja, conocer, amor, desconocido, quedar
Factura de la luz|Electricidad, pagar, energía, dinero, recibo
Vecino ruidoso|Pared, casa, música, dormir, edificio
Jefe|Trabajo, mandar, empresa, superior, oficina
Vacaciones|Viaje, descanso, playa, verano, trabajo
Atasco|Coche, tráfico, carretera, esperar, cola
Lavavajillas|Platos, lavar, cubiertos, cocina, máquina
Tupper|Comida, plástico, llevar, recipiente, tapa
Croquetas|Bechamel, jamón, fritas, comer, masa
Gimnasio|Pesas, entrenar, músculo, deporte, fuerza
Dieta|Comida, adelgazar, peso, nutrición, comer
Siesta|Dormir, tarde, sofá, cansancio, descanso
Aparcamiento|Coche, plaza, estacionar, garaje, parking
Propina|Camarero, dinero, restaurante, cuenta, extra
Regalo repetido|Cumpleaños, igual, cambiar, sorpresa, paquete
Receta|Ingredientes, cocinar, comida, instrucciones, plato
Helado|Frío, dulce, verano, cucurucho, sabor
Café|Taza, cafeína, desayuno, leche, bebida
Pijama|Dormir, ropa, noche, cama, casa
Barbería|Pelo, cortar, barba, peluquero, tijera
Pérdida de llaves|Puerta, buscar, casa, abrir, bolsillo
Colchón|Cama, dormir, muelles, descanso, almohada
Multa|Policía, pagar, coche, infracción, dinero
Avance de nómina|Sueldo, trabajo, dinero, cobrar, mes
Cuñado|Familia, pareja, hermano, Navidad, cuñada
Padrino|Bautizo, ahijado, familia, boda, protector
Cumpleaños|Tarta, velas, edad, regalo, fiesta
Portero automático|Timbre, edificio, puerta, llamar, abrir
Paquete perdido|Envío, mensajero, pedido, caja, entrega
WiFi|Internet, conexión, router, contraseña, red
Contraseña|Clave, entrar, cuenta, letras, seguridad
Papel higiénico|Baño, rollo, limpiar, váter, papel
Ducha fría|Agua, baño, temperatura, caliente, jabón
Chándal|Ropa, deporte, pantalón, gimnasio, cómodo
Cita médica|Doctor, hospital, hora, consulta, salud
Ticket de compra|Recibo, tienda, precio, pagar, papel
Bocadillo|Pan, jamón, comida, sándwich, relleno
Rebajas|Descuento, precio, ropa, tienda, comprar
Maleta|Viaje, ropa, equipaje, aeropuerto, vacaciones
Videollamada|Cámara, móvil, hablar, pantalla, reunión
Reloj inteligente|Muñeca, hora, pasos, pantalla, deporte
Desodorante|Axila, sudor, olor, aerosol, higiene
Tenedor|Comer, cubierto, dientes, plato, cuchillo
Sofá|Sentarse, salón, cojín, televisión, cómodo
Congelador|Frío, hielo, comida, nevera, congelar
Enchufe|Electricidad, corriente, pared, cable, conectar
Descuento|Precio, oferta, pagar, rebaja, porcentaje
Batería baja|Móvil, cargar, energía, porcentaje, apagarse
Tiquet de parking|Aparcar, coche, pagar, plaza, barrera
Botella reutilizable|Agua, beber, plástico, rellenar, tapón
Cargador|Cable, móvil, corriente, enchufe, batería`,
"Fiesta": `Karaoke|Cantar, micrófono, canción, música, letra
DJ|Música, discoteca, mezclar, canciones, mesa
Cotilleo|Rumor, secreto, hablar, gente, contar
Influencer|Redes, seguidores, Instagram, marca, vídeos
Selfie|Foto, cámara, móvil, cara, brazo
Meme|Imagen, internet, gracioso, viral, texto
Ghosting|Desaparecer, mensajes, ignorar, pareja, responder
Crush|Gustar, amor, persona, enamorado, flechazo
Match|Aplicación, pareja, ligar, coincidir, Tinder
Unfollow|Seguir, redes, Instagram, dejar, perfil
Spoiler|Película, final, contar, sorpresa, serie
Afterparty|Fiesta, noche, después, música, madrugada
Despedida de soltero|Boda, amigos, fiesta, casar, novio
Coreografía|Baile, pasos, música, grupo, bailar
Confeti|Fiesta, colores, papel, lanzar, celebración
Photocall|Fotos, fondo, posar, evento, cámara
Disfraz|Carnaval, ropa, personaje, máscara, fiesta
Limusina|Coche, largo, lujo, fiesta, conductor
Guirnalda|Decorar, fiesta, colgar, luces, cadena
Brindis|Copa, celebrar, salud, bebida, levantar
Campanadas|Año, uvas, medianoche, reloj, Nochevieja
Uvas de la suerte|Doce, año, campanadas, comer, Nochevieja
Cotillón|Fiesta, gorro, confeti, Nochevieja, bolsa
Amigo invisible|Regalo, secreto, sorteo, Navidad, persona
Pista de baile|Música, discoteca, bailar, suelo, gente
Discoteca|Fiesta, bailar, música, noche, luces
Festival|Música, concierto, escenario, entradas, gente
Concierto|Música, artista, escenario, público, cantar
Bolo|Bolos, bola, pista, tirar, deporte
Futbolín|Mesa, fútbol, palos, gol, jugadores
Billar|Mesa, bolas, taco, agujeros, carambola
Dardos|Diana, lanzar, punta, puntos, pared
Trivial|Preguntas, respuestas, concurso, conocimiento, juego
Bingo|Cartón, números, bolas, cantar, línea
Mímica|Gestos, hablar, adivinar, actuar, manos
Piedra papel tijera|Mano, ganar, perder, cortar, juego
Escape room|Pistas, escapar, habitación, tiempo, candado
Máquina de peluches|Garra, premio, moneda, atrapar, juguete
Toro mecánico|Montar, caer, feria, animal, máquina
Glitter|Brillo, purpurina, maquillaje, fiesta, colores
Pulsera de festival|Entrada, muñeca, música, acceso, tela
Entrada VIP|Pasar, exclusivo, acceso, evento, invitado
Pijama party|Dormir, amigos, casa, ropa, noche
Videoclip|Canción, vídeo, artista, música, pantalla
Playback|Cantar, labios, música, fingir, voz
Micrófono|Voz, cantar, sonido, hablar, grabar
Altavoz|Música, volumen, sonido, Bluetooth, caja
Sorteo|Azar, premio, número, ganador, participación
Premio|Ganar, trofeo, regalo, concurso, recompensa
Trofeo|Copa, ganar, premio, competición, metal
Aplausos|Manos, público, palmas, felicitar, ruido
Ovación|Aplausos, público, pie, gritar, espectáculo
Flash|Foto, cámara, luz, destello, fotografía
Gafas de sol|Ojos, verano, cristal, oscuras, playa
Pajarita|Cuello, traje, boda, lazo, corbata
Tacones|Zapatos, altos, mujer, andar, pies
Lentejuelas|Brillo, ropa, vestido, fiesta, coser
Serpentina|Papel, fiesta, enrollada, lanzar, color
Cuenta atrás|Segundos, tiempo, cero, empezar, reloj
Último baile|Música, final, pista, bailar, noche`,
"Absurdo": `Abuela ninja|Anciana, sigilo, artes marciales, vieja, espada
Patata con corbata|Tubérculo, traje, oficina, nudo, comida
Pato detective|Ave, pista, misterio, pico, investigar
Váter inteligente|Baño, tecnología, inodoro, robot, sentarse
Cangrejo peluquero|Pinzas, pelo, mar, cortar, tijeras
Fantasma asalariado|Espíritu, nómina, trabajo, muerto, oficina
Croqueta gigante|Bechamel, frita, enorme, comer, masa
Unicornio en paro|Caballo, cuerno, desempleo, arcoíris, trabajo
Caracol motero|Lento, moto, concha, casco, ruedas
Gato contable|Felino, números, cuentas, facturas, maullar
Pingüino en Benidorm|Ave, playa, frío, vacaciones, hielo
Tiburón vegetariano|Pez, carne, plantas, mar, dientes
Mosquito influencer|Picar, insecto, redes, seguidores, sangre
Elefante invisible|Animal, trompa, ver, grande, desaparecer
Paloma funcionaria|Ave, oficina, funcionario, volar, plaza
Silla con ansiedad|Sentarse, nervios, mueble, estrés, patas
Peluquín volador|Pelo, calvo, aire, volar, peluca
Espagueti detective|Pasta, pistas, crimen, italiano, investigar
Patinete medieval|Ruedas, castillo, edad, moverse, caballero
Dragón asmático|Fuego, respirar, monstruo, alas, falta
Aguacate millonario|Fruta, rico, dinero, verde, guacamole
Tortilla extraterrestre|Huevos, patata, alien, nave, comida
Cactus abrazable|Pinchos, planta, abrazo, verde, desierto
Momia en discoteca|Egipto, vendas, fiesta, bailar, muerto
Calcetín soltero|Pie, pareja, ropa, lavadora, solo
Zombi camarero|Muerto, servir, restaurante, propina, bandeja
Tostada con ego|Pan, orgullo, desayuno, presumir, crujiente
Rana abogada|Saltar, juicio, ley, verde, tribunal
Caballo en ascensor|Animal, subir, piso, jinete, botón
Búho trasnochador|Ave, noche, ojos, dormir, tarde
Sandía con licencia|Fruta, permiso, carnet, conducir, melón
Espía de supermercado|Secreto, compras, agente, carrito, caja
Vampiro con ajo|Sangre, dientes, noche, olor, cocina
Oso en chanclas|Animal, playa, calzado, patas, montaña
Pez con vértigo|Agua, aleta, altura, miedo, nadar
Cuchara celosa|Cubierto, sopa, tenedor, envidia, comer
Momia influencer|Vendas, redes, seguidores, Egipto, foto
Ratón culturista|Queso, gimnasio, músculo, roedor, pesas
Oruga con prisa|Insecto, caminar, rápido, patas, mariposa
Tiburón dentista|Dientes, mar, consulta, pez, muela
Sándwich fugitivo|Pan, escapar, comida, policía, relleno
Gallo DJ|Ave, música, cantar, discoteca, amanecer
Loro que susurra|Pájaro, hablar, bajo, plumas, repetir
Medusa con paraguas|Mar, lluvia, tentáculos, agua, mojar
Tortuga impaciente|Caparazón, lenta, esperar, reptil, prisa
Nube en huelga|Cielo, lluvia, trabajo, protesta, blanco
Aspiradora romántica|Limpiar, polvo, amor, casa, suelo
Bruja influencer|Escoba, magia, redes, seguidores, hechizo
Gusano con casco|Bicho, tierra, cabeza, protección, moto
Pepinillo astronauta|Verdura, espacio, nave, verde, planeta
Hormiga gigante|Insecto, enorme, colonia, pequeña, antenas
Oveja sin cobertura|Lana, móvil, señal, campo, animal
Cafetera filosófica|Café, pensar, máquina, preguntas, desayuno
Erizo en un globo|Pinchos, animal, aire, explotar, inflar
Pulpo malabarista|Tentáculos, ocho, circo, bolas, mar
Cebra con pijama|Rayas, animal, dormir, ropa, África
Galleta quejica|Dulce, protestar, horno, chocolate, comer
Canguro cartero|Bolsa, carta, Australia, correo, saltar
Panda con resaca|Oso, bambú, fiesta, dolor, beber
Salmón en patinete|Pez, ruedas, río, nadar, eléctrico`,
"Sin filtro": `Expareja|Amor, romper, antes, relación, novio
Pedos silenciosos|Olor, gas, culo, ruido, soltarse
Cita desastrosa|Pareja, quedar, ligar, vergüenza, desastre
Mentira piadosa|Verdad, engañar, inventar, dulce, ocultar
Vergüenza ajena|Ridículo, otro, incómodo, pena, cringe
Audio de siete minutos|WhatsApp, voz, largo, escuchar, mensaje
Ronquidos|Dormir, ruido, noche, respirar, cama
Sudor de sobaco|Axila, calor, olor, transpirar, camiseta
Beso francés|Lengua, labios, pareja, besar, boca
Picadura de mosquito|Insecto, piel, sangre, rascar, picor
Calzoncillos|Ropa interior, hombre, pantalón, boxer, cintura
Pantalón roto|Ropa, agujero, rasgar, pierna, tela
Caca de perro|Animal, calle, pisar, excremento, bolsa
Mojar la cama|Dormir, orina, noche, colchón, agua
Eructo|Boca, gas, ruido, comer, aire
Hipo|Diafragma, respirar, sonido, agua, espasmo
Aliento de dragón|Boca, mal, olor, fuego, respirar
Pelusilla del ombligo|Barriga, polvo, pelusa, agujero, cuerpo
Baño de gasolinera|Váter, carretera, combustible, sucio, aseo
Cita en Tinder|Aplicación, ligar, encuentro, match, pareja
Visto sin responder|Mensaje, WhatsApp, leer, azul, ignorar
Captura de pantalla|Móvil, imagen, guardar, pantalla, botón
Foto de carnet|Documento, cara, fotografía, identificación, serio
Amor platónico|Ideal, pareja, imposible, enamorado, deseo
Celos|Pareja, envidia, confianza, miedo, inseguridad
Triángulo amoroso|Tres, pareja, amor, relación, infidelidad
Ligar con emojis|Chat, dibujos, móvil, coquetear, mensajes
Baile incómodo|Música, moverse, vergüenza, ritmo, pista
Primer beso|Labios, pareja, boca, primera, amor
Declaración de amor|Sentimientos, pareja, decir, enamorado, romántico
Mensaje a la persona equivocada|Chat, enviar, error, móvil, destinatario
Pijama de abuelo|Dormir, anciano, ropa, viejo, cama
Calzón largo|Ropa interior, piernas, frío, pantalón, invierno
Depilación|Pelo, quitar, cera, cuchilla, piel
Pelo en la sopa|Comida, plato, cabello, restaurante, asco
Hambre de madrugada|Noche, comer, nevera, tarde, apetito
Borracho de fiesta|Alcohol, beber, noche, equilibrio, copas
Tortilla sin cebolla|Patata, huevo, debate, comida, ingrediente
Discusión de sobremesa|Hablar, comer, mesa, política, discutir
Papel pegado al zapato|Suela, baño, caminar, pie, rollo
Zasca|Respuesta, humillar, ingenio, golpe, comentario
Postureo|Aparentar, redes, foto, presumir, Instagram
Amigos con derecho|Amistad, pareja, sexo, relación, compromiso
Excusa barata|Mentira, justificar, inventar, razón, poco
Cuerpo de gimnasio|Músculo, entrenar, pesas, físico, fuerza
Tatuaje arrepentido|Tinta, piel, borrar, dibujo, permanente
Corte de pelo horrible|Peluquería, tijera, cabello, feo, peinado
Llamada de spam|Teléfono, publicidad, número, molestar, desconocido
Anuncio de Wallapop|Vender, segunda mano, precio, aplicación, comprar
Fiesta de empresa|Trabajo, compañeros, cena, jefe, celebrar
Beso robado|Labios, sorpresa, amor, boca, besar
Mal olor|Nariz, apestar, hedor, aroma, sentir
Vecino cotilla|Edificio, chisme, mirar, ventana, rumor
Trago amargo|Beber, sabor, decepción, líquido, pena
Cita con los suegros|Familia, pareja, padres, conocer, cena
Pelea por el mando|Televisión, sofá, canal, control, discutir
Drama de WhatsApp|Chat, mensajes, discusión, grupo, móvil
FOMO|Miedo, perder, plan, fiesta, redes
Cringe|Vergüenza, ajeno, incómodo, ridículo, pena
Besos de abuela|Cariño, mayor, labios, mejilla, familia`
};
window.CARD_PACKS = Object.fromEntries(Object.entries(PACKS).map(([name,raw])=>[name,raw.trim().split('\n').map(line=>{const [word,ban]=line.split('|');return {word,ban:ban.split(',').map(s=>s.trim()),pack:name};})]));
