"""The caterpillar's body (MS-08): a chain of segments instead of the ant's jointed legs.

Every segment is one bone under the root, with its foot point on the ground below it; the head
hangs on the first. The crawl (anim/crawl.py) lifts and moves the segments in turn, so the
contract's checks for planted feet hold for them as they do for the ant's.
"""

from dataclasses import dataclass, field

from mathutils import Vector

from .rig import Joints, Skeleton
from .spec import Gait

SEGMENTS = 10
SEGMENT_NAMES = tuple(f"segment_{k}" for k in range(1, SEGMENTS + 1))
CATERPILLAR_BONES = ("root", "head", *SEGMENT_NAMES)


@dataclass(frozen=True)
class CaterpillarSpec:
    segment_mm: float = 0.98
    """From one segment's middle to the next."""
    radius: float = 0.72
    height: float = 0.74
    """The body's middle above the ground."""
    head_radius: float = 0.6
    swing: float = 0.3
    """Share of the cycle a segment is lifted and moved on."""
    lag: float = 0.085
    """How much of a cycle each segment follows the one behind it."""
    lift_mm: float = 0.3
    gait: Gait = field(default_factory=lambda: Gait(stride=0.1, walk_frames=20))
    """`stride` in body lengths."""

    def y(self, segment: int) -> float:
        """The middle of segment `segment` (0: the first behind the head); the head is at −y."""
        return (segment - (SEGMENTS - 1) / 2) * self.segment_mm

    @property
    def body_length(self) -> float:
        return (SEGMENTS + 0.2) * self.segment_mm + self.head_radius

    @property
    def stride_length(self) -> float:
        return self.gait.stride * self.body_length


GRUB = CaterpillarSpec(segment_mm=1.0, radius=1.12, height=1.14, head_radius=0.86, lift_mm=0.22,
                       gait=Gait(stride=0.07, walk_frames=26))
"""The stag beetle's grub (M5-05b): thick and slow, drawn at about 11 mm."""


def _parent_of(name: str) -> str | None:
    if name == "root":
        return None
    return SEGMENT_NAMES[0] if name == "head" else "root"


def _joints(spec: CaterpillarSpec) -> Joints:
    front = spec.y(0) - spec.segment_mm * 0.5
    heads = {"root": Vector((0.0, 0.0, 0.0)), "head": Vector((0.0, front, spec.height))}
    tails = {"root": Vector((0.0, -0.4, 0.0)),
             "head": Vector((0.0, front - spec.head_radius, spec.height))}
    for k, name in enumerate(SEGMENT_NAMES):
        heads[name] = Vector((0.0, spec.y(k), spec.height))
        tails[name] = Vector((0.0, spec.y(k), 0.0))
    return heads, tails


CATERPILLAR = Skeleton(
    bones=CATERPILLAR_BONES,
    sockets=(),
    feet=SEGMENT_NAMES,
    parent_of=_parent_of,
    joints=_joints,
    legs=lambda spec: [],
)
