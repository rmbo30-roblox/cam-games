// Carga de sprites PNG renderizados con Blender (carpeta assets/). Si falta alguno, el juego usa su dibujo vectorial.
export const IMG = {};

export function loadSprites(names, base = 'assets/') {
  return Promise.all(names.map(n => new Promise(res => {
    const i = new Image();
    i.onload = () => { IMG[n] = i; res(); };
    i.onerror = () => res();
    i.src = base + n + '.png';
  })));
}

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const PCOL = ['red', 'blue', 'yellow', 'green'];
const PLAYER = PCOL.flatMap(c => ['idle', 'jump', 'duck', ...range(6, i => 'run' + i)].map(f => `player_${c}_${f}`));

export const MARIO_SPRITES = [
  'tile_brick', 'tile_question', 'tile_used', 'tile_hard', 'tile_ground_top', 'tile_ground', 'pipe_top', 'pipe_body',
  ...PLAYER,
  'enemy_hongo_0', 'enemy_hongo_1', 'enemy_hongo_sq', 'enemy_erizo_0', 'enemy_erizo_1', 'enemy_bat_0', 'enemy_bat_1',
  'boss_0', 'boss_1', 'boss_roar', 'torpedo',
  ...range(8, i => 'coin_' + i), ...range(8, i => 'star_' + i),
];
export const RUNNER_SPRITES = [...PLAYER, 'obst_crate', 'obst_beam'];
export const FRUIT_SPRITES = ['fruit_apple', 'fruit_orange', 'fruit_melon', 'fruit_lemon', 'fruit_bomb'];
export const HUB_SPRITES = [];
