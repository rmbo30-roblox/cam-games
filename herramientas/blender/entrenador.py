"""Entrenador 3D para el juego de Yoga: un PNG transparente por postura, a partir de las coordenadas del juego."""
import bpy, json, math, os
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
poses = {p['id']: p for p in json.load(open(os.path.join(HERE, 'poses.json')))}
ELEGIDAS = list(poses)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, hexa, rough=0.55):
    m = bpy.data.materials.new(name); m.use_nodes = True
    rgb = [((int(hexa[i:i+2], 16) / 255) ** 2.2) for i in (0, 2, 4)]
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    return m
PIEL, POLERA, CALZA = mat('piel', 'e8ac84'), mat('polera', '20c997'), mat('calza', '4c4f8f')
PELO, OJO, BOCA, MAT = mat('pelo', '3b2418'), mat('ojo', '1b1b25', .2), mat('boca', 'a8463f'), mat('colchoneta', 'ae3ec9', .8)

def obj(mesh_op, material, col, **kw):
    mesh_op(**kw); o = bpy.context.object
    o.data.materials.append(material); bpy.ops.object.shade_smooth()
    for c in o.users_collection: c.objects.unlink(o)
    col.objects.link(o); return o

def ball(col, p, r, m, scale=(1, 1, 1)):
    o = obj(bpy.ops.mesh.primitive_uv_sphere_add, m, col, location=p, radius=r, segments=32, ring_count=16)
    o.scale = scale; return o

def limb(col, a, b, r1, r2, m):
    a, b = Vector(a), Vector(b); d = b - a
    o = obj(bpy.ops.mesh.primitive_cone_add, m, col, location=(a + b) / 2, radius1=r1, radius2=r2, depth=d.length, vertices=32)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    ball(col, a, r1, m); ball(col, b, r2, m)

def build(pid):
    f = dict(poses[pid]['fig'])
    if pid == 'guerrero':                                        # ambos pies apoyados
        for k in ('anL', 'anR'): f[k] = [f[k][0], max(poses[pid]['fig']['anL'][1], poses[pid]['fig']['anR'][1])]
    if pid == 'arbol':                                           # manos un poco más arriba, sin tapar la cabeza
        for k in ('wrL', 'wrR'): f[k] = [f[k][0], f[k][1] - .14]
    col = bpy.data.collections.new(pid); sc.collection.children.link(col)
    P = lambda k, y=0.0: Vector((f[k][0], y, -f[k][1]))
    hip = (P('hipL') + P('hipR')) / 2; sho = (P('shL') + P('shR')) / 2
    up = (sho - hip).normalized()
    # tronco
    limb(col, hip + up * .06, hip + up * .36, .19, .16, POLERA)
    limb(col, hip + up * .34, sho - up * .08, .16, .23, POLERA)
    limb(col, P('shL'), P('shR'), .105, .105, POLERA)
    ball(col, hip + up * .02, .2, CALZA, (1.05, .85, .8))
    # piernas
    for s in 'LR':
        front = -.13 if (pid == 'arbol' and s == 'R') else 0      # pie apoyado por delante de la otra pierna
        limb(col, P('hip' + s), P('kn' + s), .135, .095, CALZA)
        limb(col, P('kn' + s), P('an' + s, front), .095, .062, CALZA)
        side = -1 if f['an' + s][0] < 0 else 1
        ball(col, P('an' + s, front) + Vector((side * .05, -.06, -.04)), .08, PIEL, (1.35, 1.5, .75))
    # brazos
    for s in 'LR':
        y = -.06 if pid == 'arbol' else 0
        yw = y
        if pid == 'oracion': y, yw = -.1, -.29                        # manos por delante del pecho
        limb(col, P('sh' + s), P('el' + s, y), .095, .068, PIEL)
        limb(col, P('sh' + s), P('sh' + s).lerp(P('el' + s, y), .45), .108, .09, POLERA)
        limb(col, P('el' + s, y), P('wr' + s, yw), .068, .048, PIEL)
        d = (P('wr' + s) - P('el' + s)).normalized()
        if pid == 'oracion': ball(col, Vector((-.036 if s == 'L' else .036, yw, -f['wr' + s][1] + .05)), .07, PIEL, (.6, .7, 1.35))
        else: ball(col, P('wr' + s, y) + d * .07, .07, PIEL, (.95, .7, 1.1))
    # cabeza
    h = hip + up * (sho - hip).length + up * .36
    limb(col, sho, h - up * .12, .072, .065, PIEL)
    ball(col, h, .205, PIEL, (.95, .92, 1.05))
    ball(col, h + Vector((0, .05, .055)), .218, PELO, (1, .95, 1))
    ball(col, h + Vector((0, .1, .27)), .095, PELO)
    for s in (-1, 1):
        ball(col, h + Vector((s * .072, -.185, .012)), .026, OJO, (1, .6, 1.25))
        ball(col, h + Vector((s * .195, 0, -.01)), .042, PIEL, (.6, .8, 1))
    for i in range(-3, 4):                                             # sonrisa
        ball(col, h + Vector((i * .018, -.188, -.075 + (i * i) * .0028)), .011, BOCA)
    # colchoneta
    xs = [f['anL'][0], f['anR'][0]]; floor = -max(f['anL'][1], f['anR'][1]) - .11
    ball(col, Vector(((min(xs) + max(xs)) / 2, 0, floor)), 1, MAT, ((max(xs) - min(xs)) / 2 + .38, .42, .035))
    for m in (POLERA, CALZA):
        partes = [o for o in col.objects if o.data.materials[0] == m]
        bpy.ops.object.select_all(action='DESELECT')
        for o in partes: o.select_set(True)
        bpy.context.view_layer.objects.active = partes[0]; bpy.ops.object.join()
        o = bpy.context.object; o.name = pid + '_' + m.name
        r = o.modifiers.new('fundir', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .016; r.use_smooth_shade = True
        sm = o.modifiers.new('suavizar', 'SMOOTH'); sm.iterations = 8; sm.factor = .6
    return col

cam_data = bpy.data.cameras.new('cam'); cam_data.type = 'ORTHO'; cam_data.ortho_scale = 3.35
cam = bpy.data.objects.new('cam', cam_data); sc.collection.objects.link(cam); sc.camera = cam
tilt = math.radians(5); cam.rotation_euler = (math.radians(90) - tilt, 0, 0)
cam.location = (0, -8 * math.cos(tilt), .22 + 8 * math.sin(tilt))
for name, energy, rx, rz in (('principal', 2.6, 50, -35), ('relleno', .9, 70, 50), ('contra', 2.0, -50, 20)):
    l = bpy.data.lights.new(name, 'SUN'); l.energy = energy; l.angle = math.radians(20)
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.rotation_euler = (math.radians(rx), 0, math.radians(rz))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.55, .6, .8, 1); bg.inputs['Strength'].default_value = .5
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 64; sc.cycles.use_denoising = True
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x = sc.render.resolution_y = 640; sc.render.image_settings.color_mode = 'RGBA'

cols = [build(p) for p in ELEGIDAS]
for c in cols:
    for o in cols: o.hide_render = o is not c
    sc.render.filepath = os.path.join(HERE, 'yoga_' + c.name + '.png'); bpy.ops.render.render(write_still=True)
# el .blend queda con una postura visible; las otras, ocultas en su colección
for c in cols: c.hide_render = c.hide_viewport = c is not cols[0]
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'entrenador_yoga.blend'))
