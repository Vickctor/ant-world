"""bmesh primitives for low-poly models: ellipsoids, gems, tubes, lathed shapes and slabs.

A `MeshBuilder` collects parts in one bmesh. Every part is painted with a palette slot (its UVs
point at the slot's cell), so a finished mesh needs one material only. Only the data API is
used, never context-dependent `bpy.ops`, which keeps the result deterministic in the background.
Faces are flat-shaded unless a part asks for smooth shading (docs/ASSETS.md: flat low-poly).
"""

import math
import random
from collections.abc import Callable, Iterable, Sequence

import bmesh
import bpy
from mathutils import Matrix, Vector

from .. import palette

Vec3 = tuple[float, float, float]


class MeshBuilder:
    def __init__(self) -> None:
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")
        self.bone = self.bm.verts.layers.int.new("bone")
        """Skinned models: the one bone each vertex follows (index into to_object's `bones`)."""

    # -- parts ---------------------------------------------------------------------------------

    def ellipsoid(self, center: Vec3, radii: Vec3, segments: int, rings: int, slot: str,
                  rotation: Matrix | None = None, smooth: bool = False) -> list[bmesh.types.BMFace]:
        """A UV-sphere ellipsoid; `segments` around, `rings` from pole to pole."""
        matrix = _placement(center, radii, rotation)
        made = bmesh.ops.create_uvsphere(self.bm, u_segments=max(3, segments),
                                         v_segments=max(2, rings), radius=1.0, matrix=matrix)
        return self._finish(made["verts"], slot, smooth)

    def gem(self, center: Vec3, radii: Vec3, subdivisions: int, slot: str,
            rotation: Matrix | None = None, smooth: bool = False) -> list[bmesh.types.BMFace]:
        """An icosphere ellipsoid (20 · 4^(n-1) triangles); 0 gives an octahedron (8)."""
        matrix = _placement(center, radii, rotation)
        if subdivisions <= 0:
            verts = self._octahedron(matrix)
        else:
            verts = bmesh.ops.create_icosphere(self.bm, subdivisions=subdivisions, radius=1.0,
                                               matrix=matrix)["verts"]
        return self._finish(verts, slot, smooth)

    def tube(self, points: Sequence[Vec3], radii: Sequence[float], segments: int, slot: str,
             smooth: bool = False, caps: bool = True,
             ring_bones: Sequence[int] | None = None) -> list[bmesh.types.BMFace]:
        """A tapered tube through `points`, closed with flat caps unless `caps` is false.

        `ring_bones` binds each ring of vertices to a bone (see `assign`): a tube that spans
        a joint then bends there instead of breaking apart.
        """
        if len(points) < 2 or len(points) != len(radii):
            raise ValueError("a tube needs at least two points and one radius per point")
        segments = max(3, segments)
        path = [Vector(p) for p in points]
        rings: list[list[bmesh.types.BMVert]] = []
        normal_hint = Vector((0.0, 0.0, 1.0))
        for i, point in enumerate(path):
            before = path[max(0, i - 1)]
            after = path[min(len(path) - 1, i + 1)]
            direction = (after - before).normalized()
            side = direction.cross(normal_hint)
            if side.length < 1e-6:
                side = direction.cross(Vector((1.0, 0.0, 0.0)))
            side.normalize()
            up = side.cross(direction).normalized()
            ring = []
            for k in range(segments):
                angle = 2 * math.pi * k / segments
                offset = (side * math.cos(angle) + up * math.sin(angle)) * radii[i]
                vert = self.bm.verts.new(point + offset)
                if ring_bones is not None:
                    vert[self.bone] = ring_bones[i]
                ring.append(vert)
            rings.append(ring)
        faces = []
        for a, b in zip(rings, rings[1:]):
            for k in range(segments):
                k2 = (k + 1) % segments
                faces.append(self.bm.faces.new((a[k], a[k2], b[k2], b[k])))
        if caps:
            faces.append(self.bm.faces.new(list(reversed(rings[0]))))
            faces.append(self.bm.faces.new(rings[-1]))
        verts = [v for ring in rings for v in ring]
        return self._finish(verts, slot, smooth)

    def lathe(self, profile: Sequence[tuple[float, float]], segments: int, slot: str,
              center: Vec3 = (0.0, 0.0, 0.0), smooth: bool = False) -> list[bmesh.types.BMFace]:
        """A shape turned around +Z from (radius, z) pairs listed bottom to top.

        A radius of 0 at either end becomes a single pole vertex.
        """
        segments = max(3, segments)
        cx, cy, cz = center
        rows: list[list[bmesh.types.BMVert]] = []
        for radius, z in profile:
            if radius <= 1e-9:
                rows.append([self.bm.verts.new((cx, cy, cz + z))])
                continue
            rows.append([
                self.bm.verts.new((cx + radius * math.cos(2 * math.pi * k / segments),
                                   cy + radius * math.sin(2 * math.pi * k / segments), cz + z))
                for k in range(segments)
            ])
        for a, b in zip(rows, rows[1:]):
            for k in range(segments):
                k2 = (k + 1) % segments
                if len(a) == 1:
                    self.bm.faces.new((a[0], b[k], b[k2]))
                elif len(b) == 1:
                    self.bm.faces.new((a[k], a[k2], b[0]))
                else:
                    self.bm.faces.new((a[k], a[k2], b[k2], b[k]))
        if len(rows[0]) > 1:
            self.bm.faces.new(list(reversed(rows[0])))
        if len(rows[-1]) > 1:
            self.bm.faces.new(rows[-1])
        verts = [v for row in rows for v in row]
        return self._finish(verts, slot, smooth)

    def loft(self, rings: Sequence[Sequence[Vec3]], slot: str,
             edge_slots: Sequence[str] | None = None) -> list[bmesh.types.BMFace]:
        """A closed solid through cross-sections: `rings` are polygons of equal length, in the
        same winding, listed along the shape; consecutive rings are joined by quads, the first
        and the last are capped.

        `edge_slots` paints the side strip of each polygon edge (edge k runs from point k to
        point k + 1); the caps, and every strip without one, take `slot`.
        """
        if len(rings) < 2:
            raise ValueError("a loft needs at least two rings")
        count = len(rings[0])
        if count < 3 or any(len(ring) != count for ring in rings):
            raise ValueError("a loft's rings need the same number of points, at least three")
        if edge_slots is not None and len(edge_slots) != count:
            raise ValueError("a loft needs one slot per ring edge")
        verts = [[self.bm.verts.new(point) for point in ring] for ring in rings]
        faces: list[bmesh.types.BMFace] = []
        for a, b in zip(verts, verts[1:]):
            for k in range(count):
                k2 = (k + 1) % count
                face = self.bm.faces.new((a[k], a[k2], b[k2], b[k]))
                face.smooth = False
                self.paint((face,), edge_slots[k] if edge_slots is not None else slot)
                faces.append(face)
        for cap in (list(reversed(verts[0])), verts[-1]):
            face = self.bm.faces.new(cap)
            face.smooth = False
            self.paint((face,), slot)
            faces.append(face)
        return faces

    def slab(self, outline: Sequence[tuple[float, float]], thickness: float, slot: str,
             under: str | None = None, lift: Callable[[float, float], float] | None = None,
             matrix: Matrix | None = None) -> list[bmesh.types.BMFace]:
        """A thin, closed plate such as a leaf.

        `outline` is a polygon around (0, 0) in x, y, counter-clockwise, that every ray from the
        origin crosses once (the faces fan out from it). `lift(x, y)` bends the plate: the z of
        its underside. `under` paints the underside and the rim (default: `slot`); `matrix`
        places the plate.
        """
        if len(outline) < 3:
            raise ValueError("a slab needs at least three outline points")
        bend = lift if lift is not None else (lambda x, y: 0.0)
        place = matrix if matrix is not None else Matrix.Identity(4)

        def vert(x: float, y: float, z: float) -> bmesh.types.BMVert:
            return self.bm.verts.new(place @ Vector((x, y, z)))

        top_centre = vert(0.0, 0.0, bend(0.0, 0.0) + thickness)
        under_centre = vert(0.0, 0.0, bend(0.0, 0.0))
        top = [vert(x, y, bend(x, y) + thickness) for x, y in outline]
        bottom = [vert(x, y, bend(x, y)) for x, y in outline]
        top_faces: list[bmesh.types.BMFace] = []
        other: list[bmesh.types.BMFace] = []
        count = len(outline)
        for k in range(count):
            k2 = (k + 1) % count
            top_faces.append(self.bm.faces.new((top_centre, top[k], top[k2])))
            other.append(self.bm.faces.new((under_centre, bottom[k2], bottom[k])))
            other.append(self.bm.faces.new((bottom[k], bottom[k2], top[k2], top[k])))
        for face in top_faces + other:
            face.smooth = False
        self.paint(top_faces, slot)
        self.paint(other, under if under is not None else slot)
        return top_faces + other

    # -- edits ---------------------------------------------------------------------------------

    def jitter(self, faces: Iterable[bmesh.types.BMFace], amount: float,
               rng: random.Random) -> None:
        """Moves each vertex of `faces` by up to `amount` along every axis."""
        for vert in _verts_of(self.bm, faces):
            vert.co += Vector((rng.uniform(-amount, amount), rng.uniform(-amount, amount),
                               rng.uniform(-amount, amount)))

    def flatten_below(self, faces: Iterable[bmesh.types.BMFace], z: float = 0.0) -> None:
        """Presses every vertex below `z` up to it: a flat base that rests on the ground."""
        for vert in _verts_of(self.bm, faces):
            if vert.co.z < z:
                vert.co.z = z

    def paint(self, faces: Iterable[bmesh.types.BMFace], slot: str) -> None:
        u, v = palette.uv_for(slot)
        for face in faces:
            for loop in face.loops:
                loop[self.uv].uv = (u, v)

    def recolour(self, colours: dict[str, str]) -> None:
        """Moves every loop painted with a key of `colours` to its value's cell (an insect
        built from the ant's parts takes its own palette row)."""
        targets = {tuple(round(c, 4) for c in palette.uv_for(old)): palette.uv_for(new)
                   for old, new in colours.items()}
        for face in self.bm.faces:
            for loop in face.loops:
                uv = loop[self.uv].uv
                target = targets.get((round(uv.x, 4), round(uv.y, 4)))
                if target is not None:
                    loop[self.uv].uv = target

    def paint_by_normal(self, faces: Iterable[bmesh.types.BMFace], up: str, side: str, down: str,
                        up_above: float = 0.55, down_below: float = -0.35) -> None:
        """Lighter slot on upward faces, darker on downward ones (a cheap baked shading)."""
        for face in faces:
            face.normal_update()
            nz = face.normal.z
            self.paint((face,), up if nz > up_above else down if nz < down_below else side)

    def assign(self, faces: Iterable[bmesh.types.BMFace], bone: int) -> None:
        """Binds every vertex of `faces` rigidly to one bone (contract: one bone per vertex)."""
        for vert in _verts_of(self.bm, faces):
            vert[self.bone] = bone

    def rest_on_ground(self) -> None:
        """Moves the whole mesh up or down so its lowest point is at z = 0 (contract: origin
        on the ground)."""
        if not self.bm.verts:
            return
        low = min(vert.co.z for vert in self.bm.verts)
        for vert in self.bm.verts:
            vert.co.z -= low

    # -- output --------------------------------------------------------------------------------

    def to_object(self, name: str, material: bpy.types.Material,
                  collection: bpy.types.Collection,
                  bones: Sequence[str] | None = None) -> bpy.types.Object:
        """Triangulates, fixes normals and links a new object at the origin.

        With `bones`, every vertex joins the vertex group of its bone (see `assign`) with weight
        1, ready for an armature modifier.

        The triangulator emits a quad's two triangles in a varying order, so the faces are
        sorted by their vertex indices afterwards: the same recipe gives a byte-identical .glb.
        """
        bm = self.bm
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.triangulate(bm, faces=bm.faces, quad_method="BEAUTY", ngon_method="BEAUTY")
        bm.verts.index_update()
        bm.faces.index_update()
        ordered = sorted(bm.faces, key=lambda face: tuple(sorted(v.index for v in face.verts)))
        rank = {face.index: position for position, face in enumerate(ordered)}
        bm.faces.sort(key=lambda face: rank[face.index])
        bm.faces.index_update()
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(material)
        obj = bpy.data.objects.new(name, mesh)
        collection.objects.link(obj)
        attribute = mesh.attributes.get("bone")
        if bones is not None and attribute is not None:
            members: dict[int, list[int]] = {}
            for index, item in enumerate(attribute.data):
                members.setdefault(item.value, []).append(index)
            for bone_index, bone in enumerate(bones):
                group = obj.vertex_groups.new(name=bone)
                if bone_index in members:
                    group.add(members[bone_index], 1.0, "REPLACE")
        if attribute is not None:
            mesh.attributes.remove(attribute)
        return obj

    # -- internals -----------------------------------------------------------------------------

    def _finish(self, verts: Sequence[bmesh.types.BMVert], slot: str,
                smooth: bool) -> list[bmesh.types.BMFace]:
        faces = _faces_of(self.bm, verts)
        for face in faces:
            face.smooth = smooth
        self.paint(faces, slot)
        return faces

    def _octahedron(self, matrix: Matrix) -> list[bmesh.types.BMVert]:
        axis = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
        v = [self.bm.verts.new(matrix @ Vector(a)) for a in axis]
        for a, b in ((0, 2), (2, 1), (1, 3), (3, 0)):
            self.bm.faces.new((v[a], v[b], v[4]))
            self.bm.faces.new((v[b], v[a], v[5]))
        return v


def triangle_count(obj: bpy.types.Object) -> int:
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def _placement(center: Vec3, radii: Vec3, rotation: Matrix | None) -> Matrix:
    scale = Matrix.Diagonal((*radii, 1.0))
    turn = rotation.to_4x4() if rotation is not None else Matrix.Identity(4)
    return Matrix.Translation(center) @ turn @ scale


def _faces_of(bm: bmesh.types.BMesh,
              verts: Iterable[bmesh.types.BMVert]) -> list[bmesh.types.BMFace]:
    """The faces around `verts`, once each, in a stable order."""
    bm.faces.index_update()
    seen: dict[int, bmesh.types.BMFace] = {}
    for vert in verts:
        for face in vert.link_faces:
            seen.setdefault(face.index, face)
    return list(seen.values())


def _verts_of(bm: bmesh.types.BMesh,
              faces: Iterable[bmesh.types.BMFace]) -> list[bmesh.types.BMVert]:
    """The vertices of `faces`, once each, in a stable order."""
    bm.verts.index_update()
    seen: dict[int, bmesh.types.BMVert] = {}
    for face in faces:
        for vert in face.verts:
            seen.setdefault(vert.index, vert)
    return list(seen.values())
