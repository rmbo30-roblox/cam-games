# Piso interactivo

Juegos proyectados en el suelo con un proyector HY300 y una webcam que detecta los pies. Alternativa propia al Glow Fit. Dueño: Ricardo. Responder y escribir la interfaz en español.

## Archivos
- `piso-interactivo.html`: la app completa, un solo archivo sin dependencias. Se abre con doble clic en Chrome o Edge en el PC conectado por HDMI.
- `pruebas/prueba.py`: prueba de punta a punta con cámara simulada (Playwright).

## Cómo funciona
1. **Calibración:** proyecta 4 círculos, los ubica en la cámara y calcula una homografía (`findDots`, `homography`). Luego mide el retardo (`hold`) y aprende cómo ve la cámara cada color en cada celda de 48x27 (`learn`, `model`).
2. **Detección:** `expect` arma el color esperado por celda, `shadeMap` corrige por los dibujos y `detect` marca lo que difiere. De cada silueta solo cuenta el extremo más cercano al proyector, porque la pierna tapa lo de atrás.
3. **Pisada:** `press` pone `z.on` en cada zona. Los juegos solo leen `z.on` y cambian `z.c`.

## Reglas para no romper la detección
- Las baldosas usan solo colores de `PAL`. Un color nuevo debe entrar a la lista `cols` de `learn`.
- Fondos claros, nunca negro: sin luz no se distingue el pie.
- Nada de movimiento continuo sobre las baldosas; los cambios son por pasos. Cada cambio deja la celda ciega durante `hold` ms (unos 450).
- Dibujos semitransparentes, con `icon`. Textos solo en la franja superior o en `z.label`.
- En `detect`, la unión vertical de 4 filas evita que una pierna cuente como dos pies. No reducirla.

## Agregar cosas
- **Tema:** una entrada en `THEMES` y sus dibujos en `ART`. Verde, amarillo, rojo y blanco son comunes a todos.
- **Juego:** una función que define `zones`, `hud` y `scene=now=>{}`, parte con `ready3` y termina con `finish`. Se suma en `menu` y en `games` de cada tema.

## Modos nuevos (en `piso-interactivo.html`)
- **Memoria** (`memoria`): 6 baldosas, secuencia que crece de a una, 3 vidas. Durante la entrada las baldosas NO cambian de color: una celda recién cambiada queda ciega `hold` ms y un pie parado se leería como pisada nueva. Solo cuenta el flanco (pie que entra), no el pie que sigue ahí.
- **Duelo** (`duelo`): 2 jugadores, 3x3 baldosas por lado, 45 s, una baldosa verde por lado.
- **Conquista** (`conquista`): 4x3, 60 s. Pisar pinta verde; la máquina pinta rojo cada vez más rápido (no toca baldosas pisadas). No distingue quién pisa: sirve para 1 persona o un equipo.
- **Sumas** (`sumas`): 4 baldosas con números (`z.lpx` agranda el rótulo), 60 s, error resta 3 s. Colores fijos, igual que Memoria.
- `hud.c` es un texto central opcional. El menú es una grilla de hasta 4 columnas (`choose`); la última opción siempre es blanca.
- `window.piso` (zones, hud, hold) es solo lectura, para las pruebas.
- Corregido: Esc dentro de un juego lanzado desde el menú abría los ajustes en vez del menú.

## Estado
- Listo: 7 juegos (pisa la luz, lava, luche, memoria, duelo, conquista, sumas), 6 temas, menú de 8 baldosas con los pies, récords, modo mouse.
- Probado solo con cámara simulada (`pruebas/prueba.py`, tema Dinosaurios). Falta la prueba con el HY300 y la webcam reales.
- Prueba: `python pruebas/prueba.py 1 240,207,160 [juegos]`, juegos = luz,lava,luche,memoria,duelo,conquista,sumas. Con otra ruta de Chromium: `PISO_CHROME`.
