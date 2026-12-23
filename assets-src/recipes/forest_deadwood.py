"""The forest's dead wood (M7-03a, ADR-0108): two rotting logs, a broken stump, fallen branches.

A log lies along +X, 340 mm long and 33 mm in radius; the game stretches it to the layout's
length and thickness, which is also what the ants walk round. The stump stands at a log's thick
end, inside the same room. The branches are only for show: a few mm thick, half in the litter.
"""

import math
import random

from hvart.meshgen.primitives import MeshBuilder
from hvart.meshgen.wood import cap, hash01, lattice

LENGTH = 340.0
RADIUS = 33.0
AXIS = RADIUS * 0.75


def build(ctx) -> None:
    ctx.prop("log_mossy", "mohás rönk", log_mossy, "box", "wood_rotten", budget=(2800, 800, 110))
    ctx.prop("log_hollow", "odvas rönk", log_hollow, "box", "wood_rotten", budget=(2800, 800, 110))
    ctx.prop("stump_broken", "letört tuskó", stump, "ellipsoid", "wood_rotten",
             budget=(1300, 420, 90))
    ctx.prop("branch_forked", "villás ág", branch_forked, "box", "twig", budget=(420, 170, 50))
    ctx.prop("branch_dry", "száraz ág", branch_dry, "box", "twig", budget=(420, 170, 50))


def _log(mb: MeshBuilder, lod: int, rng: random.Random, bark: str, torn: float, hollow: bool) -> None:
    segments = (24, 12, 6)[lod]
    rows = [(-0.5 + k / (26, 9, 2)[lod]) * LENGTH for k in range((26, 9, 2)[lod] + 1)]
    phase = rng.uniform(0, 6.28)

    def bare(angle: float, x: float) -> bool:
        """Where the bark has come off: patches along the log."""
        patch = math.sin(x / 41.0 + phase) + math.sin(2 * angle + x / 67.0 - phase)
        return lod < 2 and patch > torn

    def place(angle: float, x: float):
        t = x / LENGTH + 0.5
        k = round(angle / (2 * math.pi) * segments)
        r = RADIUS * (1.02 - 0.14 * t) * (1 + 0.05 * math.sin(x / 29.0 + phase))
        r *= 0.9 if bare(angle, x) else 1.0 + 0.02 * math.sin(5 * angle + x / 50.0)
        # The broken ends are ragged.
        edge = abs(x) > LENGTH / 2 - 1
        push = 14.0 * hash01(k * 1.9, x) * (1 if x > 0 else -1) if edge and lod < 2 else 0.0
        shift = 0.0 if edge else (hash01(k * 1.7, x * 0.03) - 0.5) * LENGTH / len(rows) * 0.8
        return (x - push + shift, r * math.cos(angle), AXIS + r * math.sin(angle))

    def slot(angle: float, x: float, _face) -> str:
        return "wood_rotten" if bare(angle, x) else bark

    faces = lattice(mb, rows, segments, place, slot, bark=(1, 1.4))
    deep = LENGTH / 2 - (75 if hollow else 4)
    cap(mb, faces, segments, True, (deep, 0.0, AXIS), "wood_hollow" if hollow else "wood_pale")
    cap(mb, faces, segments, False, (-LENGTH / 2 + 6, 0.0, AXIS), "wood_rotten_dark")
    if hollow and lod < 2:
        # The rim round the hollow: rotten wood between the bark and the dark inside.
        n = (12, 8)[lod]
        x = LENGTH / 2 - 9
        mb.lathe([(0.0, 0.0), (0.1, 0.0)], 3, "wood_hollow", center=(x - 60, 0.0, AXIS))
        for k in range(n):
            a = 2 * math.pi * k / n
            r = RADIUS * 0.72
            mb.gem((x - 5, r * math.cos(a), AXIS + r * math.sin(a)), (9, 5.5, 5.5), 0,
                   "wood_rotten_dark" if k % 2 else "wood_rotten")
    mb.flatten_below(mb.bm.faces, 0.0)


def _brackets(mb: MeshBuilder, lod: int, rng: random.Random, count: int) -> None:
    """Bracket fungus: half plates in steps up the log's side."""
    if lod == 2:
        return
    for k in range(count):
        x = -90 + 26 * k + rng.uniform(-6, 6)
        z = AXIS + rng.uniform(-6, 14)
        out = math.sqrt(max(1.0, RADIUS ** 2 - (z - AXIS) ** 2)) * 0.96
        size = rng.uniform(9, 15)
        for lift, share, slot in ((0.0, 1.0, "bracket_rim"), (0.1, 0.9, "bracket")):
            mb.ellipsoid((x, -out, z + size * lift), (size * share, size * 0.85 * share, size * 0.24),
                         (12, 6)[lod], (5, 3)[lod], slot)


def log_mossy(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """An oak log under moss, bracket fungus on its side and the stub of a bough."""
    _log(mb, lod, rng, "bark_oak", 1.15, hollow=False)
    _brackets(mb, lod, rng, 6)
    if lod < 2:
        mb.tube([(70, 6, AXIS + 24), (82, 12, AXIS + 48), (86, 13, AXIS + 56)], [9, 6.5, 5],
                (10, 5)[lod], "bark_oak", bark=(1, 0.3))


def log_hollow(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A pine log rotted hollow, its bark peeling off in patches."""
    _log(mb, lod, rng, "bark_pine", 0.55, hollow=True)
    _brackets(mb, lod, rng, 3)


def stump(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """The stump a log broke from: a ragged crown of splinters round a rotten middle."""
    segments = (24, 12, 6)[lod]
    rows = [0.0, 8.0, 20.0, 34.0, 48.0] if lod < 2 else [0.0, 14.0, 46.0]
    top = rows[-1]

    def place(angle: float, z: float):
        k = round(angle / (2 * math.pi) * segments)
        r = 30.0 * (1 + 0.42 * math.exp(-z / 9.0) * (0.75 + 0.25 * math.cos(5 * angle)))
        r *= 1 + 0.035 * math.sin(7 * angle)
        rise = 34.0 * hash01(k * 2.3, 4.0) - 10.0 if z == top else 0.0
        return (r * math.cos(angle), r * math.sin(angle), z + rise)

    faces = lattice(mb, rows, segments, place, lambda _angle, _z, _face: "bark_oak", bark=(1, 0.3))
    cap(mb, faces, segments, True, (0.0, 0.0, 26.0), "wood_rotten")
    if lod == 2:
        return
    for k in range((9, 5)[lod]):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(6, 22)
        mb.lathe([(4.2, 0.0), (0.0, rng.uniform(12, 30))], 4, "wood_pale" if k % 2 else
                 "wood_rotten_dark", center=(r * math.cos(a), r * math.sin(a), 24.0))


def _branch(mb: MeshBuilder, lod: int, rng: random.Random, points, thick: float, twigs) -> None:
    """A fallen branch along `points` with side twigs (at, turn, length)."""
    sides = (8, 5, 3)[lod]
    count = len(points)
    radii = [thick * (1 - 0.6 * k / (count - 1)) for k in range(count)]
    mb.tube(points, radii, sides, "bark_oak", bark=(1, 1))
    for at, turn, length in twigs if lod < 2 else twigs[:1]:
        x, y, z = points[at]
        tip = (x + length * math.cos(turn), y + length * math.sin(turn), z + rng.uniform(1, 9))
        middle = ((x + tip[0]) / 2, (y + tip[1]) / 2 + 2, (z + tip[2]) / 2 + 1.5)
        size = radii[at] * 0.62
        mb.tube([(x, y, z), middle, tip], [size, size * 0.8, size * 0.45], max(3, sides - 1),
                "bark_oak", bark=(1, 0.5))
    mb.flatten_below(mb.bm.faces, 0.0)
    mb.rest_on_ground()


def branch_forked(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A forked branch, 170 mm long."""
    _branch(mb, lod, rng, [(-85, -6, 2.4), (-40, 4, 3.4), (5, 0, 3.0), (48, -9, 3.6),
                           (85, -4, 2.2)], 3.6,
            [(2, 0.7, 70), (1, -0.8, 42), (3, -0.7, 28), (3, 0.8, 22)])


def branch_dry(mb: MeshBuilder, lod: int, rng: random.Random) -> None:
    """A short dry branch, 110 mm long."""
    _branch(mb, lod, rng, [(-55, 3, 1.8), (-18, -4, 2.6), (20, 2, 2.2), (55, 9, 1.6)], 2.6,
            [(1, 0.9, 36), (2, -0.8, 30), (2, 0.6, 20)])
