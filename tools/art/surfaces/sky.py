"""Halves a photographed sky (.hdr), as often as asked: `python3 sky.py in.hdr out.hdr 512`.

The game only lights the scene with it, blurred over whole directions, so half the width is as
good as the whole and a quarter of the download (ADR-0120).
"""

import sys

import numpy as np


def read(path):
    data = open(path, "rb").read()
    head, _, rest = data.partition(b"\n\n")
    size, _, body = rest.partition(b"\n")
    _, height, _, width = size.split()
    height, width = int(height), int(width)
    rows = np.zeros((height, 4, width), np.uint8)
    at = 0
    for y in range(height):
        if body[at] != 2 or body[at + 1] != 2:
            raise ValueError("only run-length coded rows are read")
        at += 4
        for channel in range(4):
            x = 0
            while x < width:
                count = body[at]
                if count > 128:
                    rows[y, channel, x : x + count - 128] = body[at + 1]
                    x += count - 128
                    at += 2
                else:
                    rows[y, channel, x : x + count] = np.frombuffer(body, np.uint8, count, at + 1)
                    x += count
                    at += 1 + count
    scale = np.ldexp(1.0, rows[:, 3].astype(int) - 136)
    return head, (rows[:, :3] * scale[:, None]).transpose(0, 2, 1)


def halved(light):
    height, width, _ = light.shape
    return light.reshape(height // 2, 2, width // 2, 2, 3).mean(axis=(1, 3))


def coded(channel):
    """One row of one channel, run-length coded."""
    out, x, width = bytearray(), 0, len(channel)
    while x < width:
        run = 1
        while x + run < width and run < 127 and channel[x + run] == channel[x]:
            run += 1
        if run > 2:
            out += bytes((128 + run, channel[x]))
            x += run
            continue
        end = x + 1
        while end < width and end - x < 128:
            if end + 2 < width and channel[end] == channel[end + 1] == channel[end + 2]:
                break
            end += 1
        out.append(end - x)
        out += bytes(channel[x:end])
        x = end
    return out


def write(path, head, light):
    height, width, _ = light.shape
    most = light.max(axis=2)
    _, exponent = np.frexp(most)
    scale = np.where(most > 1e-32, np.ldexp(1.0, 8 - exponent), 0)
    rgb = np.clip(light * scale[..., None], 0, 255).astype(np.uint8)
    shared = np.where(most > 1e-32, exponent + 128, 0).astype(np.uint8)
    with open(path, "wb") as file:
        file.write(head + b"\n\n" + f"-Y {height} +X {width}\n".encode())
        for y in range(height):
            file.write(bytes((2, 2, width >> 8, width & 255)))
            for channel in (*rgb[y].T, shared[y]):
                file.write(coded(channel.tolist()))


if __name__ == "__main__":
    source, target, wanted = sys.argv[1], sys.argv[2], int(sys.argv[3])
    header, picture = read(source)
    while picture.shape[1] > wanted:
        picture = halved(picture)
    write(target, header, picture)
    print(picture.shape, picture.mean())
