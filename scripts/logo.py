#!/usr/bin/env python3
"""Turn a logo into the one-colour silhouette the companies marquee uses.

Usage: python3 scripts/logo.py <source.png> <name> [--knock-out-white]

Writes assets/logos/<name>.png: the source's alpha channel, cropped to its
ink, 80 px tall, filled with the dark theme's foreground (#ede8df). The light
theme turns it black with a CSS filter, so one file serves both themes.

The source must be a PNG with a transparent background. Rasterise an SVG
first (any browser screenshot with a transparent page works). Pass
--knock-out-white when white artwork sits inside a coloured shape and should
read as a hole, as with the Product Hunt "P".
Requires Pillow.
"""
import os
import sys

from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEIGHT = 80
INK = (237, 232, 223)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 2:
        sys.exit(__doc__)
    src, name = args
    im = Image.open(src).convert("RGBA")
    alpha = im.getchannel("A")
    if "--knock-out-white" in sys.argv:
        r, g, b, _ = im.split()
        darkest = ImageChops.darker(ImageChops.darker(r, g), b)
        alpha = ImageChops.multiply(alpha, darkest.point(lambda v: 0 if v > 235 else 255))
    box = alpha.point(lambda v: 255 if v > 12 else 0).getbbox()
    if not box:
        sys.exit("No opaque pixels found. Does the source have a transparent background?")
    alpha = alpha.crop(box)
    width = max(1, round(alpha.size[0] * HEIGHT / alpha.size[1]))
    alpha = alpha.resize((width, HEIGHT), Image.LANCZOS)
    out = Image.new("RGBA", (width, HEIGHT), INK + (0,))
    out.putalpha(alpha)
    path = os.path.join(ROOT, "assets", "logos", name + ".png")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out.save(path, optimize=True)
    print(f'wrote {path}: use width="{width}" height="{HEIGHT}" on the <img>')


if __name__ == "__main__":
    main()
