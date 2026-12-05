#!/usr/bin/env python3
"""Generate Boo's app icon and menu-bar template icon procedurally (Pillow only)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ICON_DIR = ROOT / "src-tauri" / "icons"
ICON_DIR.mkdir(parents=True, exist_ok=True)


def app_icon(size=1024):
    s = 4
    S = size * s
    base = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    for y in range(S):
        t = y / S
        d.line((0, y, S, y), fill=(int(39 + 14 * (1 - t)), int(28 + 10 * (1 - t)), int(72 + 30 * (1 - t)), 255))
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-S * .2, -S * .4, S * .8, S * .55), fill=(132, 96, 255, 145))
    gd.ellipse((S * .45, S * .3, S * 1.2, S * 1.1), fill=(52, 145, 255, 90))
    glow = glow.filter(ImageFilter.GaussianBlur(S * .14))
    base.alpha_composite(glow)
    star = ImageDraw.Draw(base)
    for i in range(50):
        x, y = (i * 173.0) % S, (i * 311.0 + 127) % S
        r = S * (.0015 + (i % 4) * .0009)
        star.ellipse((x - r, y - r, x + r, y + r), fill=(210, 198, 255, 40 + (i * 37) % 80))

    cx, top, bottom, width = S * .5, S * .18, S * .82, S * .5
    left, right = cx - width / 2, cx + width / 2
    char = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    cd = ImageDraw.Draw(char)
    halo = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse((left - S * .05, top - S * .05, right + S * .05, bottom + S * .04), fill=(150, 126, 255, 100))
    char.alpha_composite(halo.filter(ImageFilter.GaussianBlur(S * .065)))

    body = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(body)
    bd.ellipse((left, top, right, top + width * 1.02), fill=(248, 245, 255, 255))
    bd.rectangle((left, top + width * .5, right, bottom - S * .05), fill=(248, 245, 255, 255))
    lobes, lw, hem = 5, width / 5, bottom - S * .05
    for i in range(lobes):
        x0 = left + i * lw
        bd.ellipse((x0 - lw * .07, hem, x0 + lw * 1.07, hem + S * .055), fill=(248, 245, 255, 255))
    bd.rectangle((left, hem, right, hem + S * .026), fill=(248, 245, 255, 255))
    char.alpha_composite(body)

    shade = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    sd.ellipse((left, top + width * .55, right, bottom), fill=(188, 172, 255, 90))
    shade = shade.filter(ImageFilter.GaussianBlur(S * .05))
    shade.putalpha(Image.composite(shade.getchannel("A"), Image.new("L", (S, S), 0), body.getchannel("A")))
    char.alpha_composite(shade)

    blush = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    bl = ImageDraw.Draw(blush)
    for side in (-1, 1):
        bx = cx + side * width * .26
        by = top + width * .62
        bl.ellipse((bx - width * .12, by - width * .05, bx + width * .12, by + width * .05), fill=(255, 132, 168, 100))
    char.alpha_composite(blush.filter(ImageFilter.GaussianBlur(S * .012)))

    arms = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ad = ImageDraw.Draw(arms)
    for side in (-1, 1):
        ax = cx + side * width * .57
        ay = top + width * .48
        ad.rounded_rectangle((ax - S * .034, ay, ax + S * .034, ay + S * .135), radius=S * .034, fill=(248, 245, 255, 255))
    char.alpha_composite(arms)

    eyes = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ed = ImageDraw.Draw(eyes)
    ey, er = top + width * .5, width * .115
    for side in (-1, 1):
        ex = cx + side * width * .2
        ed.ellipse((ex - er * .85, ey - er * 1.1, ex + er * .85, ey + er * 1.05), fill=(12, 9, 22, 255))
        hr = er * .3
        ed.ellipse((ex - er * .32 - hr, ey - er * .62 - hr, ex - er * .32 + hr, ey - er * .62 + hr), fill=(255, 255, 255, 240))
        h2 = er * .14
        ed.ellipse((ex + er * .25 - h2, ey + er * .22 - h2, ex + er * .25 + h2, ey + er * .22 + h2), fill=(200, 182, 255, 170))
    char.alpha_composite(eyes)

    mouth = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    md = ImageDraw.Draw(mouth)
    my = top + width * .73
    md.arc((cx - width * .1, my - width * .045, cx + width * .1, my + width * .07), 15, 165, fill=(72, 50, 86, 235), width=int(S * .01))
    char.alpha_composite(mouth)

    tuft = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    td = ImageDraw.Draw(tuft)
    td.arc((cx - width * .01, top - S * .06, cx + width * .27, top + S * .065), 185, 335, fill=(248, 245, 255, 255), width=int(S * .03))
    char.alpha_composite(tuft)

    rim = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rim)
    rd.arc((left + S * .015, top + width * .05, right - S * .015, bottom), 150, 230, fill=(187, 214, 255, 125), width=int(S * .012))
    rim = rim.filter(ImageFilter.GaussianBlur(S * .003))
    char.alpha_composite(rim)
    base.alpha_composite(char)

    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * .225), fill=255)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.paste(base, (0, 0), mask)
    return out.resize((size, size), Image.LANCZOS)


def tray_icon(size=88):
    s = 8
    S = size * s
    mask = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(mask)
    left, right = S * .14, S * .86
    top, bottom = S * .09, S * .91
    w, h = right - left, bottom - top
    d.rounded_rectangle((left, top, right, top + h * .7), radius=w * .5, fill=255)
    d.rectangle((left, top + h * .36, right, bottom - h * .08), fill=255)
    hem = bottom - h * .08
    for i in range(4):
        x0 = left + i * w / 4
        d.ellipse((x0 - w * .04, hem, x0 + w * 1.04, hem + h * .14), fill=255)
    d.rectangle((left, hem, right, hem + h * .04), fill=255)
    for side in (-1, 1):
        ex = (left + right) / 2 + side * w * .2
        ey = top + h * .41
        er = w * .085
        d.ellipse((ex - er, ey - er * 1.15, ex + er, ey + er * 1.15), fill=0)
    md = ImageDraw.Draw(mask)
    my = top + h * .61
    md.arc((S * .41, my - h * .03, S * .59, my + h * .09), 15, 165, fill=0, width=int(S * .016))
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.putalpha(mask)
    return out.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    app_icon().save(ICON_DIR / "icon-source.png")
    tray_icon().save(ICON_DIR / "tray.png")
    print("Wrote app + tray icons to", ICON_DIR)
