"""Rigid transforms and two-bone inverse kinematics for procedural clips.

Poses are expressed as skinning transforms: for every bone, the rigid 4×4 matrix (armature
space) that moves its rest-pose vertices to the animated pose. The bone table of the game
stores exactly these, and clips.py turns them into Blender pose channels.
"""

import math

from mathutils import Matrix, Quaternion, Vector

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
