"""Entrenador con personaje MakeHuman (MPFB): una postura por ejecución, posada desde poses.json.  blender -b --python entrenador_mh.py -- <id>"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Matrix, Quaternion
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService

HERE = os.path.dirname(os.path.abspath(__file__))
PID = sys.argv[sys.argv.index('--') + 1]; PELO = 'ponytail01'
pose = {p['id']: p for p in json.load(open(os.path.join(HERE, 'poses.json')))}[sys.argv[sys.argv.index('--') + 1]]['fig']
bpy.ops.wm.read_homefile(use_empty=True)
sc = bpy.context.scene

def mat(name, hexa, rough=0.55):
    m = bpy.data.materials.new(name); m.use_nodes = True
    rgb = [((int(hexa[i:i+2], 16) / 255) ** 2.2) for i in (0, 2, 4)]
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    return m

# ---------- personaje adulto ----------
macro = TargetService.get_default_macro_info_dict()
macro.update(gender=0.0, age=0.5, muscle=0.6, weight=0.48, proportions=0.75, cupsize=0.35, firmness=0.6)
body = HumanService.create_human(macro_detail_dict=macro)
import bl_ext.user_default.mpfb as mpfb
T_DIR = os.path.join(os.path.dirname(mpfb.__file__), 'data', 'targets')
for rel, peso in (('mouth/mouth-angles-up', .85), ('eyes/l-eye-scale-incr', .8), ('eyes/r-eye-scale-incr', .8)):
    TargetService.load_target(body, os.path.join(T_DIR, *rel.split('/')) + '.target.gz', weight=peso, name=rel.split('/')[1])
rig = HumanService.add_builtin_rig(body, 'game_engine')
bpy.context.view_layer.update()

mix = body.shape_key_add(name='mezcla', from_mix=True)
rest = [v.co.copy() for v in mix.data]
body.shape_key_remove(mix)
B = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in rig.data.bones}
names = {g.index: g.name for g in body.vertex_groups}
def weights(v, pref):
    return sum(g.weight for g in v.groups if names[g.group].startswith(pref))

def eye_center(side):
    gi = body.vertex_groups['helper-%s-eye' % side].index
    pts = [rest[v.index] for v in body.data.vertices if any(g.group == gi for g in v.groups)]
    c = sum(pts, Vector()) / len(pts)
    return c, max((p - c).length for p in pts)
ojos = [eye_center('l'), eye_center('r')]
eye_z = ojos[0][0].z; eye_y = ojos[0][0].y

# ---------- piel, ojos, ropa y pelo del paquete CC0 de MakeHuman ----------
from bl_ext.user_default.mpfb.services.locationservice import LocationService
DATA = LocationService.get_user_data()
A = lambda *p: os.path.join(DATA, *p)
HumanService.set_character_skin(A('skins', 'young_caucasian_female', 'young_caucasian_female.mhmat'), body, skin_type='MAKESKIN')
for tipo, ruta in (('Eyes', ('eyes', 'high-poly', 'high-poly.mhclo')), ('Eyebrows', ('eyebrows', 'eyebrow001', 'eyebrow001.mhclo')),
                   ('Eyelashes', ('eyelashes', 'eyelashes01', 'eyelashes01.mhclo')),
                   ('Clothes', ('clothes', 'female_sportsuit01', 'female_sportsuit01.mhclo')), ('Hair', ('hair', PELO, PELO + '.mhclo'))):
    HumanService.add_mhclo_asset(A(*ruta), body, asset_type=tipo, subdiv_levels=1, material_type='MAKESKIN')

# colores del juego: la textura trae top azul y leggings grises; se tiñen conservando pliegues y costuras
import numpy as np
ropa = next(i for i in bpy.data.images if 'sportsuit01_diffuse' in i.name)
px = np.empty(len(ropa.pixels), dtype=np.float32); ropa.pixels.foreach_get(px); px = px.reshape(-1, 4)
rgb = px[:, :3].copy(); lum = rgb @ np.array([.3, .59, .11], dtype=np.float32)
azul = (rgb[:, 2] > rgb[:, 0] * 1.25) & (rgb[:, 2] > .15)
gris = (rgb.max(1) - rgb.min(1) < .08) & (lum < .55)
for zona, hexa in ((azul, '20c997'), (gris, '5f63c4')):
    color = np.array([int(hexa[i:i+2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)
    px[zona, :3] = np.clip(color * (lum[zona] / np.median(lum[zona]))[:, None], 0, 1)
ropa.pixels.foreach_set(px.ravel()); ropa.update(); ropa.pack()

# ---------- postura ----------
def upd(): bpy.context.view_layer.update()
PB = rig.pose.bones
def rot_about(pb, q):
    h = pb.head.copy()
    pb.matrix = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ pb.matrix; upd()
def aim(bone, child, target):
    pb = PB[bone]
    rot_about(pb, (PB[child].head - pb.head).rotation_difference(target.normalized()))
V = lambda a, b: Vector((pose[b][0] - pose[a][0], 0, -(pose[b][1] - pose[a][1])))
LADO = {'l': ('R', 1), 'r': ('L', -1)}                 # la izquierda del personaje es la derecha de la pantalla

# tronco inclinado (solo la inclinación lateral), repartido en la columna
lean = math.atan2(pose['neck'][0], -pose['neck'][1])
for b in ('spine_01', 'spine_02', 'spine_03'):
    rot_about(PB[b], Quaternion((0, 1, 0), lean / 3))

# piernas
def plano(s, ang):                                     # planta apoyada, pie girado 'ang' grados
    pb = PB['foot_' + s]
    m = Matrix.Rotation(math.radians(ang), 4, 'Z') @ rig.data.bones['foot_' + s].matrix_local.to_3x3().to_4x4()
    m.translation = pb.head; pb.matrix = m; upd()
if PID == 'guerrero':                                  # ambos pies al mismo nivel
    T = (B['calf_r'][0] - B['thigh_r'][0]).length; S = (B['foot_r'][0] - B['calf_r'][0]).length
    t_dir = V('hipL', 'knL').normalized()
    a = math.acos(min(1, (T * -t_dir.z + S) / (T + S)))
    recta = Vector((math.sin(a), 0, -math.cos(a)))
    aim('thigh_r', 'calf_r', t_dir); aim('calf_r', 'foot_r', Vector((0, 0, -1)))
    aim('thigh_l', 'calf_l', recta); aim('calf_l', 'foot_l', recta)
    plano('r', -70); plano('l', 15)
elif PID == 'arbol':                                   # el pie levantado apoya en la pierna firme
    aim('thigh_r', 'calf_r', Vector((0, 0, -1))); aim('calf_r', 'foot_r', Vector((0, 0, -1))); plano('r', -6)
    aim('thigh_l', 'calf_l', V('hipR', 'knR') + Vector((0, -.12, 0)))
    meta = PB['calf_r'].head + Vector((.11, -.05, .03))
    aim('calf_l', 'foot_l', meta - PB['calf_l'].head)
    aim('foot_l', 'ball_l', Vector((-.25, -.1, -1)))
else:
    abre = {'estrella': 18, 'silla': 22}.get(PID, 6)
    for s, (k, sg) in LADO.items():
        aim('thigh_' + s, 'calf_' + s, V('hip' + k, 'kn' + k)); aim('calf_' + s, 'foot_' + s, V('kn' + k, 'an' + k))
        plano(s, abre * sg)

# brazos
def ik(s, meta, pista):                                # dos huesos: la muñeca llega a 'meta', el codo hacia 'pista'
    hombro = PB['upperarm_' + s].head.copy()
    L1 = (PB['lowerarm_' + s].head - hombro).length; L2 = (PB['hand_' + s].head - PB['lowerarm_' + s].head).length
    d = meta - hombro; D = min(d.length, (L1 + L2) * .999); u = d.normalized()
    c = max(-1, min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)))
    n = (pista - u * pista.dot(u)).normalized()
    codo = hombro + u * (L1 * c) + n * (L1 * math.sqrt(1 - c * c))
    aim('upperarm_' + s, 'lowerarm_' + s, codo - hombro); aim('lowerarm_' + s, 'hand_' + s, meta - PB['lowerarm_' + s].head)
def palma(s, hacia):                                   # palma hacia 'hacia' sin cambiar adónde apuntan los dedos
    h = PB['hand_' + s]
    dedos = (PB['middle_01_' + s].head - h.head).normalized()
    def falta():
        eje = (PB['middle_01_' + s].head - h.head).normalized()
        nor = (PB['index_01_' + s].head - h.head).cross(PB['pinky_01_' + s].head - h.head).normalized()
        if s == 'r': nor = -nor
        a = nor - eje * nor.dot(eje); b = hacia - eje * hacia.dot(eje)
        if a.length < 1e-4 or b.length < 1e-4: return eje, 0
        return eje, math.atan2(a.cross(b).dot(eje), a.dot(b))
    eje, ang = falta()                                 # la mitad del giro la hace el antebrazo (evita torcer la muñeca)
    rot_about(PB['lowerarm_' + s], Quaternion((h.head - PB['lowerarm_' + s].head).normalized(), ang * .5))
    aim('hand_' + s, 'middle_01_' + s, dedos)
    eje, ang = falta()
    rot_about(h, Quaternion(eje, ang))
arriba = PID in ('montana', 'silla', 'lateral', 'arbol')
for s, (k, sg) in LADO.items():
    if arriba: rot_about(PB['clavicle_' + s], Quaternion((0, 1, 0), -sg * math.radians(18)))
    if PID == 'arbol':
        ik(s, Vector((sg * .024, -.02, B['head'][1].z + .09)), Vector((sg, 0, 0)))
        aim('hand_' + s, 'middle_01_' + s, Vector((-sg * .06, 0, 1))); palma(s, Vector((-sg, 0, 0)))
    elif PID == 'oracion':
        ik(s, Vector((sg * .022, -.23, B['spine_03'][0].z - .02)), Vector((sg, .1, -.45)))
        aim('hand_' + s, 'middle_01_' + s, Vector((-sg * .05, -.15, 1))); palma(s, Vector((-sg, 0, 0)))
    else:
        aim('upperarm_' + s, 'lowerarm_' + s, V('sh' + k, 'el' + k))
        aim('lowerarm_' + s, 'hand_' + s, V('el' + k, 'wr' + k))
        aim('hand_' + s, 'middle_01_' + s, V('el' + k, 'wr' + k))
        palma(s, Vector((-sg, 0, 0)) if arriba else Vector((0, -.3, -1)))
if PID in ('arbol', 'oracion'):                        # manos juntas: dedos estirados y cerrándose hacia las puntas
    for s, (k, sg) in LADO.items():
        d = Vector((-sg * .09, -.15 if PID == 'oracion' else 0, 1))
        for f in ('index', 'middle', 'ring', 'pinky'):
            aim(f + '_01_' + s, f + '_02_' + s, d); aim(f + '_02_' + s, f + '_03_' + s, d)
            pb = PB[f + '_03_' + s]; rot_about(pb, (pb.tail - pb.head).rotation_difference(d.normalized()))
ESC = 1.16                                             # cabeza un poco grande: estilo juego
PB['head'].scale = (ESC,) * 3; upd()

def bola(p, r, m, esc=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(location=p, radius=r, segments=48, ring_count=24)
    o = bpy.context.object; o.scale = esc; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

# ---------- escena: colchoneta, cámara y luces ----------
def limites():
    dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in sc.collection.all_objects:
        if o.type == 'MESH':
            e = o.evaluated_get(dg); m = e.to_mesh()
            pts += [o.matrix_world @ v.co for v in m.vertices]; e.to_mesh_clear()
    return (Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)]))
lo, hi = limites()
cx = (rig.matrix_world @ PB['pelvis'].head).x
pies = [rig.matrix_world @ PB['foot_' + s].head for s in 'lr']
apoyo = [p for p in pies if p.z < min(q.z for q in pies) + .15]
x0, x1 = min(p.x for p in apoyo), max(p.x for p in apoyo)
bola(Vector(((x0 + x1) / 2, 0, lo.z - .008)), 1, mat('colchoneta', 'ae3ec9', .8), ((x1 - x0) / 2 + .24, .26, .012))
orto = 2.5
print('CAJA', PID, 'alto_px', round((hi.z - lo.z) / orto * 640), 'x_px', round(320 + (lo.x - cx) / orto * 640), round(320 + (hi.x - cx) / orto * 640))
cam_data = bpy.data.cameras.new('cam'); cam_data.type = 'ORTHO'; cam_data.ortho_scale = orto
cam = bpy.data.objects.new('cam', cam_data); sc.collection.objects.link(cam); sc.camera = cam
tilt = math.radians(5); cam.rotation_euler = (math.radians(90) - tilt, 0, 0)
cz = lo.z + (598 - 320) / 640 * orto
cam.location = (cx, -8 * math.cos(tilt), cz + 8 * math.sin(tilt))
for name, energy, rx, rz, tono in (('principal', 2.8, 52, -35, (1, .95, .9)), ('relleno', .8, 75, 55, (.85, .9, 1)), ('contra', 3.2, -55, 30, (.8, .85, 1))):
    l = bpy.data.lights.new(name, 'SUN'); l.energy = energy; l.angle = math.radians(20); l.color = tono
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.rotation_euler = (math.radians(rx), 0, math.radians(rz))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (.55, .6, .8, 1); bg.inputs['Strength'].default_value = .45
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 96; sc.cycles.use_denoising = True
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x = sc.render.resolution_y = 640; sc.render.image_settings.color_mode = 'RGBA'
rig.hide_render = True
sc.render.filepath = os.path.join(HERE, 'yoga_' + PID + '.png'); bpy.ops.render.render(write_still=True)
