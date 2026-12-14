"""The worker ant's proportions (docs/ASSETS.md "A hangya"): every size, joint and gait value.

Units are millimetres in Blender axes: +Z up, the ant faces −Y, its left side is +X. The origin
is on the ground under the mesosoma. Positions are given for the left side; the right side
mirrors x. The style follows the owner's choice of 2026-12-13 ("közepes" cuteness): the head
about 20% bigger than a real Lasius niger worker's, the eyes about twice the real size, a
round gaster.

A recipe changes the look by passing different values to `AntSpec` (dataclasses.replace), never
by editing the generated .blend.
"""

from dataclasses import dataclass, field, fields, replace

Vec3 = tuple[float, float, float]

def mirror(point: Vec3) -> Vec3:
    return (-point[0], point[1], point[2])


@dataclass(frozen=True)
class Ellipsoid:
    center: Vec3
    radii: Vec3
    tilt_deg: float = 0.0
    """Rotation about +X: positive tips the front (−y) end down."""


@dataclass(frozen=True)
class LegSpec:
    pair: str
    """front, mid or hind (bone names: leg_<pair>_coxa.L …)."""
    hip: Vec3
    """The coxa's joint on the mesosoma."""
    trochanter: Vec3
    """The coxa's far end: the femur's joint."""
    foot: Vec3
    """Neutral foot point (the tarsus tip) on the ground, z = 0."""
    femur: float
    tibia: float
    """Segment lengths; the knee follows from them by inverse kinematics (knee up and out)."""
    femur_radius: float
    tibia_radius: float
    phase: float
    """Gait phase of the left leg: tripod A (front-left, mid-right, hind-left) is 0, B is 0.5."""


@dataclass(frozen=True)
class Gait:
    stance: float = 0.55
    """Share of the cycle a foot spends on the ground."""
    stride: float = 0.6
    """Distance the body covers in one walk cycle, in body lengths; a foot sweeps
    stance × stride of it while it is on the ground."""
    lift: float = 0.08
    """Swing height of a foot, in body lengths."""
    walk_frames: int = 24
    """Also `carry_walk`'s: the same stride, so the game steps both by the distance walked."""
    idle_frames: int = 60
    feed_frames: int = 48
    tend_frames: int = 48
    rest_frames: int = 90
    """Dozing breathes slowly: three seconds a breath."""
    dead_frames: int = 2
    """A corpse lies still (M2-03): one pose held over the shortest clip the pipeline takes. A
    single frame would be two equal keys, which the glTF exporter writes as a STEP animation,
    and the bone-table bake (tools/assets/bakeAnim.ts) reads only LINEAR ones."""
    lay_frames: int = 72
    """The queen's laying (M2-01): one slow push of the gaster."""
    fps: int = 30


@dataclass(frozen=True)
class AntSpec:
    # Body. The petiole belongs to the gaster bone, which pivots at the petiole's front joint.
    gaster: Ellipsoid = Ellipsoid((0, 1.36, 0.66), (0.54, 0.64, 0.5), tilt_deg=-8)
    petiole: Ellipsoid = Ellipsoid((0, 0.62, 0.62), (0.14, 0.09, 0.2))
    gaster_joint: Vec3 = (0, 0.52, 0.6)
    pronotum: Ellipsoid = Ellipsoid((0, -0.3, 0.7), (0.3, 0.36, 0.27), tilt_deg=6)
    propodeum: Ellipsoid = Ellipsoid((0, 0.24, 0.63), (0.23, 0.36, 0.21), tilt_deg=-10)
    mesosoma_joint: Vec3 = (0, -0.02, 0.64)
    neck: Vec3 = (0, -0.64, 0.72)
    head: Ellipsoid = Ellipsoid((0, -1.08, 0.8), (0.52, 0.48, 0.45), tilt_deg=15)

    # Face. Eyes and glints are on the left; the right side mirrors them.
    eye: Ellipsoid = Ellipsoid((0.42, -1.25, 0.9), (0.13, 0.2, 0.16))
    glint: Ellipsoid = Ellipsoid((0.5, -1.37, 1.0), (0.035, 0.035, 0.035))
    mandible: tuple[Vec3, ...] = ((0.2, -1.45, 0.57), (0.17, -1.63, 0.5), (0.05, -1.74, 0.48))
    mandible_radii: tuple[float, ...] = (0.07, 0.06, 0.025)
    socket_mouth: Vec3 = (0, -1.76, 0.45)
    scape: tuple[Vec3, ...] = ((0.17, -1.43, 0.88), (0.55, -1.63, 1.45))
    scape_radii: tuple[float, ...] = (0.05, 0.06)
    funiculus: tuple[Vec3, ...] = ((0.55, -1.63, 1.45), (0.8, -2.03, 1.2), (0.95, -2.38, 0.85),
                                   (1.0, -2.53, 0.65))
    funiculus_radii: tuple[float, ...] = (0.045, 0.045, 0.065, 0.045)

    legs: tuple[LegSpec, ...] = (
        LegSpec("front", (0.17, -0.46, 0.5), (0.3, -0.53, 0.36), (1.0, -1.23, 0.0),
                femur=0.8, tibia=0.95, femur_radius=0.085, tibia_radius=0.06, phase=0.0),
        LegSpec("mid", (0.19, 0.04, 0.46), (0.34, 0.04, 0.33), (1.4, 0.12, 0.0),
                femur=0.8, tibia=0.9, femur_radius=0.082, tibia_radius=0.056, phase=0.5),
        LegSpec("hind", (0.17, 0.4, 0.46), (0.3, 0.48, 0.32), (1.25, 1.37, 0.0),
                femur=0.9, tibia=1.1, femur_radius=0.082, tibia_radius=0.056, phase=0.0),
    )
    coxa_radius: float = 0.09

    mesosoma_lod2_radii: Vec3 = (0.27, 0.62, 0.26)
    """The lowest level of detail draws the mesosoma as one shape about its joint."""
    wing_stubs: tuple[Ellipsoid, ...] = ()
    """A queen's stumps where she shed her wings (M2-01), on the left; the right mirrors
    them. Bound to the mesosoma; none on a worker."""

    gait: Gait = field(default_factory=Gait)

    @property
    def body_length(self) -> float:
        """Mandible tip to the end of the gaster, along the body (mm)."""
        front = self.mandible[-1][1] - self.mandible_radii[-1]
        g = self.gaster
        back = g.center[1] + g.radii[1]
        return back - front

    @property
    def sweep(self) -> float:
        """How far a foot moves backwards relative to the body while it is on the ground."""
        return self.gait.stance * self.gait.stride * self.body_length

    @property
    def stride_length(self) -> float:
        """Distance covered by one walk cycle (mm), exported for the game as strideLength."""
        return self.gait.stride * self.body_length

    @property
    def lift(self) -> float:
        return self.gait.lift * self.body_length


_UNSCALED = {"tilt_deg", "phase", "pair", "gait"}
"""Fields that are angles, timings or names: a scaled spec keeps them."""


def _scale(value, k: float):
    if isinstance(value, bool) or isinstance(value, str):
        return value
    if isinstance(value, (int, float)):
        return value * k
    if isinstance(value, tuple):
        return tuple(_scale(item, k) for item in value)
    if hasattr(value, "__dataclass_fields__"):
        return scaled(value, k)
    return value


def scaled(spec, k: float):
    """`spec` (an AntSpec, Ellipsoid or LegSpec) grown by `k` in every length; angles, gait
    phases and timings stay. A queen is built at the worker's scale, then grown to her size."""
    changes = {f.name: _scale(getattr(spec, f.name), k) for f in fields(spec)
               if f.name not in _UNSCALED}
    return replace(spec, **changes)
