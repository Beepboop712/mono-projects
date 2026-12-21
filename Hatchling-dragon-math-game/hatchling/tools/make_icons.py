#!/usr/bin/env python3
"""Draw the app icon for The Hatchling: an egg on a green hill at sunset, cracked open far enough
for two dragon eyes to look out, with a few sparks in the air.

    python3 hatchling/tools/make_icons.py

Standard library only. The picture is a list of shapes in the game's own colours, worked out point by point,
so it can be drawn again at any size. The sizes a tablet or phone asks for are written to
hatchling/tools/app/icons/, where build_app.py picks them up. It takes a few seconds.
"""
import math
import struct
import sys
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent / 'app' / 'icons'


def rgb(h):
    return (float(h >> 16 & 255), float(h >> 8 & 255), float(h & 255))


def mix(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


NAVY = rgb(0x141a4a)                      # the game's outlines
DARK = rgb(0x0d1136)                      # inside the egg
SUN = rgb(0xffd93b)                       # sparks, spots and eyes
GOLD = rgb(0xf0a81c)
WHITE = rgb(0xffffff)
SKY = ((0.0, rgb(0x1a2163)), (0.45, rgb(0x6b3f8f)), (0.75, rgb(0xe0736a)), (1.0, rgb(0xffb054)))
HILL_TOP, HILL_LOW = rgb(0x4cc978), rgb(0x178a58)
EGG_LIGHT, EGG_MID, EGG_DEEP = rgb(0xb4fff3), rgb(0x63f2e4), rgb(0x21a9bd)

# Every length is a share of the icon's width; (0, 0) is the top left corner.
LINE = 0.020                              # the outline
PIVOT_X, PIVOT_Y = 0.5, 0.56              # what stands in front shrinks towards this point on icons that get trimmed
EGG_X, EGG_Y, EGG_W, EGG_H = 0.5, 0.49, 0.215, 0.30     # the egg's middle, half its width, half its height


def on_egg(a, b):
    """A point given in half-widths and half-heights from the egg's middle."""
    return (EGG_X + a * EGG_W, EGG_Y + b * EGG_H)


# The crack: a jagged band across the egg, its upper edge from left to right and its lower edge back again.
GAP = [on_egg(a, b) for a, b in (
    (-1.2, -0.36), (-0.62, -0.50), (-0.36, -0.34), (-0.08, -0.52), (0.20, -0.36), (0.48, -0.52), (0.74, -0.38), (1.2, -0.46),
    (1.2, -0.15), (0.70, -0.07), (0.44, -0.21), (0.16, -0.05), (-0.12, -0.21), (-0.40, -0.03), (-0.66, -0.19), (-1.2, -0.09))]
GAP_TOP = min(p[1] for p in GAP)
GAP_LOW = max(p[1] for p in GAP)
EYES = (on_egg(-0.27, -0.262), on_egg(0.27, -0.262))
SPOTS = ((0.440, 0.625, 0.036), (0.585, 0.535, 0.028), (0.530, 0.695, 0.024), (0.625, 0.640, 0.018), (0.385, 0.705, 0.016))
SPARKS = ((0.815, 0.235, 0.050), (0.175, 0.345, 0.036), (0.860, 0.500, 0.026))


def in_egg(x, y, grow=0.0):
    v = (y - EGG_Y) / (EGG_H + grow)
    if v <= -1.0 or v >= 1.0:
        return False
    u = (x - EGG_X) / ((EGG_W + grow) * (1.0 + 0.16 * v))      # narrower towards the top
    return u * u + v * v <= 1.0


def in_oval(x, y, cx, cy, rx, ry, turn=0.0):
    dx, dy = x - cx, y - cy
    if turn:
        c, s = math.cos(turn), math.sin(turn)
        dx, dy = dx * c + dy * s, dy * c - dx * s
    return (dx / rx) ** 2 + (dy / ry) ** 2 <= 1.0


def in_shape(points, x, y):
    inside = False
    xj, yj = points[-1]
    for xi, yi in points:
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        xj, yj = xi, yi
    return inside


def in_tile(x, y, r=0.225):
    """A square with rounded corners, for icons that are shown just as they are."""
    dx = max(abs(x - 0.5) - (0.5 - r), 0.0)
    dy = max(abs(y - 0.5) - (0.5 - r), 0.0)
    return dx * dx + dy * dy <= r * r


def colour(x, y, shrink):
    """The colour of the picture at one point."""
    col = SKY[-1][1]
    for i in range(1, len(SKY)):
        if y <= SKY[i][0]:
            lo, hi = SKY[i - 1], SKY[i]
            col = mix(lo[1], hi[1], max(0.0, (y - lo[0]) / (hi[0] - lo[0])))
            break
    x = (x - PIVOT_X) / shrink + PIVOT_X
    y = (y - PIVOT_Y) / shrink + PIVOT_Y

    d = math.hypot(x - 0.5, y - 0.60) / 0.50                    # the sun's glow behind the egg
    if d < 1.0:
        col = mix(col, SUN, 0.62 * (1.0 - d) ** 2)

    for sx, sy, r in SPARKS:                                    # sparks: the diamonds the game scatters about
        dx, dy = abs(x - sx), abs(y - sy)
        if dx / (0.62 * (r + 0.012)) + dy / (r + 0.012) <= 1.0:
            col = NAVY
            if dx / (0.62 * r) + dy / r <= 1.0:
                col = mix(WHITE, SUN, min(1.0, 0.35 + (dx + dy) / r))

    if in_oval(x, y, 0.5, 1.12, 0.78 + LINE, 0.38 + LINE):      # the hill
        col = NAVY
        if in_oval(x, y, 0.5, 1.12, 0.78, 0.38):
            col = mix(HILL_TOP, HILL_LOW, min(1.0, max(0.0, (y - 0.74) / 0.26)))
            if in_oval(x, y, 0.5, 0.797, 0.19, 0.032):          # the egg's shadow on it
                col = mix(col, NAVY, 0.32)

    if in_egg(x, y, LINE):                                      # the egg
        col = NAVY
        if in_egg(x, y):
            t = 0.5 + ((x - EGG_X) / EGG_W * 0.45 + (y - EGG_Y) / EGG_H * 0.55) * 0.62
            t = min(1.0, max(0.0, t))
            col = mix(EGG_LIGHT, EGG_MID, t * 2.0) if t < 0.5 else mix(EGG_MID, EGG_DEEP, t * 2.0 - 1.0)
            if GAP_TOP < y < GAP_LOW and in_shape(GAP, x, y):
                col = DARK
                for ex, ey in EYES:
                    if in_oval(x, y, ex, ey, 0.036, 0.032):
                        col = mix(SUN, GOLD, min(1.0, max(0.0, (y - ey) / 0.032 * 0.5 + 0.5)))
                        if in_oval(x, y, ex, ey, 0.010, 0.026):
                            col = DARK
                        if in_oval(x, y, ex + 0.014, ey - 0.012, 0.007, 0.007):
                            col = WHITE
            else:
                for sx, sy, r in SPOTS:
                    if in_oval(x, y, sx, sy, r, r):
                        col = mix(SUN, GOLD, min(1.0, max(0.0, ((x - sx) + (y - sy)) / r * 0.5 + 0.35)))
                if in_oval(x, y, 0.425, 0.272, 0.019, 0.050, 0.60) or in_oval(x, y, 0.352, 0.560, 0.014, 0.058, 0.10):
                    col = mix(col, WHITE, 0.55)                 # two glints of light
    return col


def draw(size, shrink=1.0, rounded=False, fine=4):
    """The picture as rows of pixels. Edges are smoothed by looking at them more closely than at flat colour."""
    step = 1.0 / size

    def at(x, y):
        if rounded and not in_tile(x, y):
            return (0.0, 0.0, 0.0, 0.0)
        c = colour(x, y, shrink)
        return (c[0], c[1], c[2], 255.0)

    corners = [[at(i * step, j * step) for i in range(size + 1)] for j in range(size + 1)]
    edge = [bytearray(size) for _ in range(size)]
    for j in range(size):
        top, low = corners[j], corners[j + 1]
        row = edge[j]
        for i in range(size):
            a = top[i]
            for b in (top[i + 1], low[i], low[i + 1]):
                if a[3] != b[3] or abs(a[0] - b[0]) > 6 or abs(a[1] - b[1]) > 6 or abs(a[2] - b[2]) > 6:
                    row[i] = 1
                    break
    rows = []
    for j in range(size):
        out = bytearray(size * 4)
        around = [edge[k] for k in (j - 1, j, j + 1) if 0 <= k < size]
        for i in range(size):
            close = size <= 64 or any(e[i] or (i and e[i - 1]) or (i + 1 < size and e[i + 1]) for e in around)
            if close:
                got = [at((i + (a + 0.5) / fine) * step, (j + (b + 0.5) / fine) * step)
                       for b in range(fine) for a in range(fine)]
            else:
                got = (corners[j][i], corners[j][i + 1], corners[j + 1][i], corners[j + 1][i + 1])
            alpha = sum(g[3] for g in got)
            if alpha:
                out[i * 4:i * 4 + 4] = bytes((int(sum(g[0] * g[3] for g in got) / alpha + 0.5),
                                              int(sum(g[1] * g[3] for g in got) / alpha + 0.5),
                                              int(sum(g[2] * g[3] for g in got) / alpha + 0.5),
                                              int(alpha / len(got) + 0.5)))
        rows.append(out)
    return rows


def png(rows, size):
    """Rows of red, green, blue and alpha as a PNG file. A picture with no clear pixels is written without alpha."""
    solid = all(row[k] == 255 for row in rows for k in range(3, len(row), 4))
    wide = 3 if solid else 4
    if solid:
        rows = [bytearray(b for k, b in enumerate(row) if k % 4 != 3) for row in rows]

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)

    def cost(data):
        return sum(v if v < 128 else 256 - v for v in data)

    raw = bytearray()
    above = bytearray(size * wide)
    for row in rows:
        left = bytes(row[:wide]) + bytes((row[k] - row[k - wide]) & 255 for k in range(wide, len(row)))
        up = bytes((row[k] - above[k]) & 255 for k in range(len(row)))
        raw += (b'\x01' + left) if cost(left) <= cost(up) else (b'\x02' + up)
        above = row
    head = struct.pack('>IIBBBBB', size, size, 8, 2 if solid else 6, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', head) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')


# name, size, how much smaller the egg is drawn, rounded corners
WANTED = (
    ('favicon-32.png', 32, 1.0, True),
    ('icon-192.png', 192, 1.0, True),                 # shown as it is
    ('icon-512.png', 512, 1.0, True),
    ('icon-maskable-192.png', 192, 0.78, False),      # Android trims these to a circle or a rounded square
    ('icon-maskable-512.png', 512, 0.78, False),
    ('apple-touch-icon-152.png', 152, 0.94, False),   # iPad; iOS rounds the corners itself
    ('apple-touch-icon-167.png', 167, 0.94, False),   # iPad Pro
    ('apple-touch-icon-180.png', 180, 0.94, False),   # iPhone
)


def main():
    only = sys.argv[1:]
    OUT.mkdir(parents=True, exist_ok=True)
    for name, size, shrink, rounded in WANTED:
        if only and name not in only:
            continue
        data = png(draw(size, shrink, rounded, 3 if size >= 512 else 4), size)
        (OUT / name).write_bytes(data)
        print('%-28s %4d px  %6.1f KB' % (name, size, len(data) / 1000))
    return 0


if __name__ == '__main__':
    sys.exit(main())
