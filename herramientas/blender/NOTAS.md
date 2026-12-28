# Entrenador 3D para Yoga (prototipo)

- `entrenador.py` genera los PNG y el `.blend` a partir de `poses.json` (coordenadas copiadas de `yoga.html`).
- Ejecutar: `blender --background --python entrenador.py` (hecho y probado con Blender 5.3.1 como módulo de Python).
- `muestra.png`: Montaña, Guerrero II y Árbol.

## Pendiente
- Hecho: 7 posturas en `assets/yoga_*.png`, usadas por `yoga.html`. Para regenerarlas, ejecutar el script y copiar los PNG a `assets/`.
- Reutilizar en Fitness, Simón, Baile y Muro.
- Sin resolver: en algunos juegos se perdió la detección de cabeza (falta saber cuáles).
- Sin resolver: con 3 personas no detecta bien.

## Personaje actual (MakeHuman)
Las imágenes de `assets/yoga_*.png` salen de `entrenador_mh.py`; `entrenador.py` genera el muñeco anterior (mismos nombres de archivo).

Requisitos (no van en el repo):
- Blender 5.3 con el complemento MPFB 2.0.18 (extensions.blender.org, GPL-3.0; solo se usa para generar).
- Paquete `makehuman_system_assets_cc0.zip` (268 MB, CC0, files.makehumancommunity.org), descomprimido en la carpeta de datos de usuario de MPFB.

Una postura por ejecución (`montana estrella guerrero arbol silla oracion lateral`):
`blender --background --python entrenador_mh.py -- guerrero`
El PNG queda junto al script; copiarlo a `assets/`.

