"""Build the original Meadow Scout GLB with only Python's standard library."""
import json
import math
import struct
from pathlib import Path

OUT = Path(__file__).with_name("scout.glb")
blob = bytearray()
views, accessors, materials, meshes, nodes, animations = [], [], [], [], [], []
palette = {
    "skin": "#f5c99b", "blush": "#f4a99e", "hair": "#4a3027",
    "eye": "#302821", "white": "#fffdf4", "gold": "#efcb65",
    "hat": "#e5ba55", "teal": "#50988c", "vest": "#74ad93",
    "leaf": "#6fa35d", "coral": "#e6845d", "brown": "#70533d",
    "pack": "#856a4c", "packlight": "#b18c5b", "sock": "#fff1d5",
}
for name, color in palette.items():
    rgb = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    materials.append({"name": name, "pbrMetallicRoughness": {
        "baseColorFactor": rgb + [1], "metallicFactor": 0, "roughnessFactor": .86}})
mat = {name: i for i, name in enumerate(palette)}


def data(values, fmt, target=None):
    while len(blob) % 4:
        blob.append(0)
    offset = len(blob)
    blob.extend(struct.pack("<" + fmt * len(values), *values))
    view = {"buffer": 0, "byteOffset": offset, "byteLength": len(blob) - offset}
    if target:
        view["target"] = target
    views.append(view)
    return len(views) - 1


def accessor(view, count, typ, component=5126, minimum=None, maximum=None):
    item = {"bufferView": view, "componentType": component, "count": count, "type": typ}
    if minimum is not None:
        item["min"], item["max"] = minimum, maximum
    accessors.append(item)
    return len(accessors) - 1


def ellipsoid_geometry():
    positions, normals, indices = [], [], []
    lon, lat = 20, 12
    for j in range(lat + 1):
        a = math.pi * j / lat
        for i in range(lon + 1):
            b = 2 * math.pi * i / lon
            v = [math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b)]
            positions.extend(v); normals.extend(v)
    for j in range(lat):
        for i in range(lon):
            n = j * (lon + 1) + i
            indices.extend([n, n + 1, n + lon + 1, n + 1, n + lon + 2, n + lon + 1])
    p = accessor(data(positions, "f", 34962), len(positions) // 3, "VEC3",
                 minimum=[-1, -1, -1], maximum=[1, 1, 1])
    n = accessor(data(normals, "f", 34962), len(normals) // 3, "VEC3")
    ix = accessor(data(indices, "H", 34963), len(indices), "SCALAR", 5123)
    return {"attributes": {"POSITION": p, "NORMAL": n}, "indices": ix}


primitive = ellipsoid_geometry()
for name, index in mat.items():
    meshes.append({"name": name + "-ellipsoid", "primitives": [{**primitive, "material": index}]})


def shaped_mesh(name, color, triangles):
    positions, normals = [], []
    for a, b, c, outward in triangles:
        ab = [b[i] - a[i] for i in range(3)]
        ac = [c[i] - a[i] for i in range(3)]
        n = [ab[1] * ac[2] - ab[2] * ac[1],
             ab[2] * ac[0] - ab[0] * ac[2],
             ab[0] * ac[1] - ab[1] * ac[0]]
        if sum(n[i] * outward[i] for i in range(3)) < 0:
            b, c = c, b
            n = [-v for v in n]
        length = math.sqrt(sum(v * v for v in n))
        if length < 1e-9:
            continue
        positions.extend(a + b + c)
        normals.extend([v / length for v in n] * 3)
    p = accessor(data(positions, "f", 34962), len(positions) // 3, "VEC3",
                 minimum=[min(positions[i::3]) for i in range(3)],
                 maximum=[max(positions[i::3]) for i in range(3)])
    n = accessor(data(normals, "f", 34962), len(normals) // 3, "VEC3")
    ix = accessor(data(list(range(len(positions) // 3)), "H", 34963),
                  len(positions) // 3, "SCALAR", 5123)
    meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": p, "NORMAL": n},
                                                 "indices": ix, "material": mat[color]}]})
    return len(meshes) - 1


def loft(name, color, rings, segments=18):
    sections = []
    for y, rx, rz, zshift in rings:
        sections.append([[rx * math.cos(2 * math.pi * i / segments), y,
                          zshift + rz * math.sin(2 * math.pi * i / segments)]
                         for i in range(segments)])
    tris = []
    for lower, upper in zip(sections, sections[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            hint = [lower[i][0] + lower[j][0], 0,
                    lower[i][2] + lower[j][2] - 2 * rings[0][3]]
            tris.extend([(lower[i], lower[j], upper[i], hint),
                         (lower[j], upper[j], upper[i], hint)])
    for i in range(segments):
        j = (i + 1) % segments
        tris.append(([0, rings[0][0], rings[0][3]], sections[0][j], sections[0][i], [0, -1, 0]))
        tris.append(([0, rings[-1][0], rings[-1][3]], sections[-1][i], sections[-1][j], [0, 1, 0]))
    return shaped_mesh(name, color, tris)


vest_mesh = loft("TailoredVest", "vest", [
    (-.35, .21, .18, 0), (-.21, .29, .245, 0), (.09, .33, .26, 0),
    (.28, .235, .19, 0),
])
boot_mesh = loft("SculptedBoot", "brown", [
    (-.10, .155, .21, .055), (-.02, .16, .20, .055),
    (.08, .11, .12, 0),
])
hair_mesh = loft("ConnectedHair", "hair", [
    (.19, .30, .25, -.035), (.29, .34, .27, -.055),
    (.39, .25, .21, -.06), (.43, .07, .08, -.055),
])
brim_top = [[x, .27 - .025 * abs(x) / .3, z] for x, z in
            [(-.30, .10), (-.25, .23), (0, .29), (.25, .23), (.30, .10)]]
brim_back = [[x, .275, .085] for x in [-.30, -.25, 0, .25, .30]]
brim_tris = []
for i in range(4):
    brim_tris.extend([(brim_top[i], brim_top[i + 1], brim_back[i], [0, 1, 0]),
                      (brim_top[i + 1], brim_back[i + 1], brim_back[i], [0, 1, 0])])
brim_mesh = shaped_mesh("CurvedCapBrim", "gold", brim_tris)


def node(name, parent=None, xyz=(0, 0, 0), scale=None, color=None, rotation=None, mesh=None):
    item = {"name": name, "translation": list(xyz)}
    if scale:
        item["scale"] = list(scale)
    if rotation:
        item["rotation"] = list(rotation)
    if color:
        item["mesh"] = mat[color]
    if mesh is not None:
        item["mesh"] = mesh
    nodes.append(item)
    number = len(nodes) - 1
    if parent is not None:
        nodes[parent].setdefault("children", []).append(number)
    return number


def ball(name, parent, color, pos, size):
    return node(name, parent, pos, size, color)


def qx(a):
    return [math.sin(a / 2), 0, 0, math.cos(a / 2)]


def qz(a):
    return [0, 0, math.sin(a / 2), math.cos(a / 2)]


root = node("MeadowScout")
body = node("Body", root, (0, .77, 0))
node("TailoredVest", body, mesh=vest_mesh)
ball("TunicPanel", body, "teal", (0, .025, .258), (.205, .285, .035))
ball("GoldCollar", body, "gold", (0, .30, .08), (.23, .075, .17))
ball("Shorts", body, "brown", (0, -.30, 0), (.27, .14, .23))
ball("CoralScarf", body, "coral", (0, .30, .20), (.23, .060, .10))
ball("ScarfKnot", body, "gold", (0, .27, .285), (.065, .075, .05))
ball("Backpack", body, "pack", (0, .04, -.31), (.29, .35, .18))
ball("BackpackFlap", body, "packlight", (0, .30, -.34), (.27, .11, .19))
ball("BackpackPocket", body, "packlight", (0, -.10, -.50), (.17, .12, .055))
for s, side in [(-1, "L"), (1, "R")]:
    ball("ShoulderStrap" + side, body, "packlight", (s * .245, .15, .19), (.065, .28, .07))
ball("LeafEmblem", body, "leaf", (0, .075, .300), (.083, .11, .015))

head = node("Head", body, (0, .49, .045), rotation=qx(-.57))
ball("SculptedHead", head, "skin", (0, 0, 0), (.385, .37, .33))
for s, side in [(-1, "L"), (1, "R")]:
    ball("Ear" + side, head, "skin", (s * .37, -.035, 0), (.075, .10, .07))
    ball("Blush" + side, head, "blush", (s * .275, -.09, .22), (.095, .055, .032))
    ball("EyeWhite" + side, head, "white", (s * .145, .075, .309), (.09, .12, .045))
    ball("Pupil" + side, head, "eye", (s * .145, .065, .354), (.050, .073, .027))
    ball("Catchlight" + side, head, "white", (s * .145 - .015, .102, .380), (.020, .025, .013))
    ball("Brow" + side, head, "hair", (s * .145, .22, .275), (.09, .018, .028))
ball("ButtonNose", head, "skin", (0, -.075, .346), (.058, .055, .06))
for i, (x, y, z) in enumerate([
    (-.14, -.175, .283), (-.095, -.212, .306), (-.047, -.232, .315),
    (0, -.238, .317), (.047, -.232, .315), (.095, -.212, .306), (.14, -.175, .283),
]):
    ball("Smile%02d" % i, head, "brown", (x, y, z), (.033, .014, .016))
node("ConnectedHair", head, mesh=hair_mesh)
for s, side in [(-1, "L"), (1, "R")]:
    ball("SideCurl" + side, head, "hair", (s * .30, .15, .14), (.09, .12, .09))
ball("ExplorerHat", head, "hat", (0, .36, -.08), (.34, .13, .26))
node("CurvedCapBrim", head, mesh=brim_mesh)
ball("HatLeaf", head, "leaf", (0, .38, .145), (.065, .085, .018))

legs, arms = [], []
for s, side in [(-1, "L"), (1, "R")]:
    leg = node("Leg" + side, root, (s * .145, .38, 0)); legs.append(leg)
    ball("LegSkin" + side, leg, "skin", (0, -.10, 0), (.105, .13, .10))
    ball("Sock" + side, leg, "sock", (0, -.18, 0), (.11, .06, .11))
    node("Boot" + side, leg, (0, -.27, 0), mesh=boot_mesh)
    arm = node("Arm" + side, body, (s * .34, .13, 0)); arms.append(arm)
    ball("Sleeve" + side, arm, "vest", (s * .02, -.035, 0), (.125, .13, .12))
    ball("Forearm" + side, arm, "skin", (s * .03, -.20, .02), (.10, .15, .10))
    ball("Hand" + side, arm, "skin", (s * .035, -.32, .035), (.105, .085, .105))
    if s == 1:
        node("ThrowHandAnchor", arm, (s * .035, -.32, .14))


def track(channels, times, target, path, values):
    count = len(times)
    clock = accessor(data(times, "f"), count, "SCALAR", minimum=[min(times)], maximum=[max(times)])
    kind = "VEC3" if path == "translation" else "VEC4"
    flattened = [v for row in values for v in row]
    output = accessor(data(flattened, "f"), count, kind)
    channels["samplers"].append({"input": clock, "output": output, "interpolation": "LINEAR"})
    channels["channels"].append({"sampler": len(channels["samplers"]) - 1,
                                  "target": {"node": target, "path": path}})


def clip(name):
    result = {"name": name, "samplers": [], "channels": []}
    animations.append(result)
    return result


idle = clip("Idle")
t = [0, .5, 1, 1.5, 2]
track(idle, t, body, "translation", [[0, .77 + d, 0] for d in [0, .012, 0, -.009, 0]])
track(idle, t, head, "rotation", [qx(a) for a in [-.57, -.55, -.57, -.59, -.57]])
for arm, sign in zip(arms, [-1, 1]):
    track(idle, t, arm, "rotation", [qz(sign * a) for a in [0, .04, 0, -.04, 0]])

walk = clip("Walk")
t = [0, .125, .25, .375, .5, .625, .75, .875, 1]
track(walk, t, body, "translation",
      [[0, .77 + d, 0] for d in [0, .045, 0, .045, 0, .045, 0, .045, 0]])
for i, limb in enumerate(legs):
    track(walk, t, limb, "rotation", [qx(math.sin(2 * math.pi * x) * (.55 if i else -.55)) for x in t])
for i, limb in enumerate(arms):
    track(walk, t, limb, "rotation", [qx(math.sin(2 * math.pi * x) * (.42 if i else -.42)) for x in t])
track(walk, t, head, "rotation", [qx(-.57 + .035 * math.sin(4 * math.pi * x)) for x in t])

throw = clip("Throw")
t = [0, .18, .40, .55, .78, 1.1]
track(throw, t, arms[1], "rotation", [qx(a) for a in [0, .75, 1.55, -1.0, -.35, 0]])
track(throw, t, arms[0], "rotation", [qx(a) for a in [0, -.15, -.3, -.15, 0, 0]])
track(throw, t, body, "rotation", [qx(a) for a in [0, .07, .12, -.11, 0, 0]])
track(throw, t, head, "rotation", [qx(a) for a in [-.57, -.62, -.66, -.51, -.55, -.57]])

gltf = {
    "asset": {"version": "2.0", "generator": "make_scout.py"},
    "scene": 0, "scenes": [{"nodes": [root]}],
    "nodes": nodes, "meshes": meshes, "materials": materials,
    "animations": animations, "buffers": [{"byteLength": len(blob)}],
    "bufferViews": views, "accessors": accessors,
}
raw = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
raw += b" " * (-len(raw) % 4)
blob.extend(b"\0" * (-len(blob) % 4))
OUT.write_bytes(
    b"glTF" + struct.pack("<II", 2, 12 + 8 + len(raw) + 8 + len(blob))
    + struct.pack("<I4s", len(raw), b"JSON") + raw
    + struct.pack("<I4s", len(blob), b"BIN\0") + blob
)
print(f"{OUT}: {OUT.stat().st_size} bytes, {len(nodes)} nodes, {len(animations)} clips")
