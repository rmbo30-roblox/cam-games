# Entrenador 3D para Yoga (prototipo)

- `entrenador.py` genera los PNG y el `.blend` a partir de `poses.json` (coordenadas copiadas de `yoga.html`).
- Ejecutar: `blender --background --python entrenador.py` (hecho y probado con Blender 5.3.1 como módulo de Python).
- `muestra.png`: Montaña, Guerrero II y Árbol.

## Pendiente
- Hecho: 7 posturas en `assets/yoga_*.png`, usadas por `yoga.html`. Para regenerarlas, ejecutar el script y copiar los PNG a `assets/`.
- Reutilizar en Fitness, Simón, Baile y Muro.
- Sin resolver: en algunos juegos se perdió la detección de cabeza (falta saber cuáles).
- Sin resolver: con 3 personas no detecta bien.
