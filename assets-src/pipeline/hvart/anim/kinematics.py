"""Rigid transforms and two-bone inverse kinematics for procedural clips, and how a body that
is rolled over settles on the ground (a corpse).

Poses are expressed as skinning transforms: for every bone, the rigid 4×4 matrix (armature
space) that moves its rest-pose vertices to the animated pose. The bone table of the game
stores exactly these, and clips.py turns them into Blender pose channels.
"""

import math

from mathutils import Matrix, Quaternion, Vector

from ..creature.spec import AntSpec, Ellipsoid

UP = Vector((0.0, 0.0, 1.0))


def about(joint: Vector, rotation: Quaternion) -> Matrix:
    """Rotation by `rotation` about the point `joint`."""
    return Matrix.Translation(joint) @ rotation.to_matrix().to_4x4() @ Matrix.Translation(-joint)


def turn(axis: tuple[float, float, float], angle: float) -> Quaternion:
    return Quaternion(Vector(axis), angle)


def segment_transform(head0: Vector, tail0: Vector, head: Vector, tail: Vector,
                      twist: Quaternion) -> Matrix:
    """Moves the rest segment head0→tail0 onto head→tail: `twist` first, then the shortest
    arc from the twisted rest direction to the new one."""
    direction = twist @ (tail0 - head0)
    rotation = direction.rotation_difference(tail - head) @ twist
    return Matrix.Translation(head) @ rotation.to_matrix().to_4x4() @ Matrix.Translation(-head0)


def knee_point(hip: Vector, foot: Vector, upper: float, lower: float) -> Vector:
    """Two-bone IK: the joint between segments `upper` and `lower` that reaches `foot`, bent
    upwards in the vertical plane through hip and foot (an ant's knee points up and out).

    An unreachable foot is clamped onto the reachable range; the slip check then reports it.
    """
    reach = foot - hip
    distance = min(max(reach.length, abs(upper - lower) + 1e-4), upper + lower - 1e-4)
    along = reach.normalized()
    side = UP - along * UP.dot(along)
    if side.length < 1e-6:
        side = Vector((1.0, 0.0, 0.0))
    side.normalize()
    cos_a = (upper * upper + distance * distance - lower * lower) / (2 * upper * distance)
    angle = math.acos(max(-1.0, min(1.0, cos_a)))
    return hip + (along * math.cos(angle) + side * math.sin(angle)) * upper


def reaches(hip: Vector, foot: Vector, upper: float, lower: float) -> bool:
    distance = (foot - hip).length
    return abs(upper - lower) < distance < upper + lower


def yaw_towards(pivot: Vector, rest: Vector, target: Vector) -> Quaternion:
    """Rotation about +Z at `pivot` that turns the horizontal direction to `rest` towards
    `target`."""
    a = (rest - pivot).xy
    b = (target - pivot).xy
    if a.length < 1e-9 or b.length < 1e-9:
        return Quaternion()
    angle = math.atan2(a.x * b.y - a.y * b.x, a.dot(b))
    return Quaternion(UP, angle)


def lowest(world: Matrix, shape: Ellipsoid, side: float = 1.0) -> float:
    """The height (z) of the lowest point of one of the spec's body ellipsoids, carried by a
    bone whose skinning transform is `world`; `side` −1 takes a left-hand shape's right twin."""
    centre = Vector((shape.center[0] * side, shape.center[1], shape.center[2]))
    tilt = Matrix.Rotation(math.radians(shape.tilt_deg), 3, "X")
    down = (world.to_3x3() @ tilt).transposed() @ UP
    return (world @ centre).z - Vector([d * r for d, r in zip(down, shape.radii)]).length


def laid(world: dict[str, Matrix], spec: AntSpec, pivot: Vector, roll: float) -> Matrix:
    """Where the root goes so that a body lies rolled over; `world` is its pose with the root
    at rest. It is turned by `roll` about its long axis through `pivot`, tipped until the head
    and the gaster both touch the ground, and set down on it."""
    def lows(root: Matrix) -> tuple[float, float]:
        head = root @ world["head"]
        front = min(lowest(head, spec.head), lowest(head, spec.eye),
                    lowest(head, spec.eye, -1.0))
        return front, lowest(root @ world["gaster"], spec.gaster)

    def rolled(pitch: float) -> Matrix:
        return about(pivot, turn((1.0, 0.0, 0.0), pitch) @ turn((0.0, 1.0, 0.0), roll))

    low, high = -0.6, 0.6
    for _ in range(32):
        pitch = (low + high) / 2
        front, back = lows(rolled(pitch))
        # Positive about X tips the head down.
        if front > back:
            low = pitch
        else:
            high = pitch
    root = rolled((low + high) / 2)
    return Matrix.Translation((0.0, 0.0, -min(lows(root)))) @ root
