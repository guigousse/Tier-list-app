"""Generates the Tiercraft app icons from code.

Usage: python3 scripts/generate-icons.py  (requires Pillow)

The app icon is four glossy tier rows (S, A, B, C) holding white cards, slightly
tilted, with a big crown sticker on the S row, on a violet to pink gradient: one
bold shape that still reads on the home screen at 60 px. The Android monochrome
icon keeps the older five-bar silhouette (mark), which reads better as one colour.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ASSETS = Path(__file__).resolve().parent.parent / "assets"
SS = 4  # supersampling factor

BG_TOP = (44, 28, 102)
BG_BOTTOM = (15, 17, 21)
GLOW = (124, 92, 255)
TIERS = [(255, 127, 127), (255, 191, 127), (255, 223, 127), (255, 255, 127), (191, 255, 127)]
LETTERS = "SABCD"
# (left edge, right edge) of each bar as a fraction of the mark width: S shortest, D longest.
BARS = [(0.0, 0.42), (0.0, 0.56), (0.0, 0.70), (0.0, 0.84), (0.0, 0.98)]
# Sticker drawn at the end of a bar (tier index → image in scripts/icon-parts, rendered
# from the .svg next to it).
PARTS = Path(__file__).resolve().parent / "icon-parts"
BAR_STICKERS = {0: "crown.png", 4: "poop.png"}
FONT = "/usr/share/fonts/opentype/inter/Inter-Black.otf"


def sticker(name: str, px: int) -> Image.Image:
    """The sticker fitted (aspect kept) in a `px` square, centred."""
    img = Image.open(PARTS / name).convert("RGBA")
    img = img.crop(img.getbbox())
    scale = px / max(img.size)
    img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    out = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    out.alpha_composite(img, ((px - img.width) // 2, (px - img.height) // 2))
    return out


def background(size: int) -> Image.Image:
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        t = y / (size - 1)
        row = tuple(round(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOTTOM))
        for x in range(size):
            px[x, y] = row
    glow = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(glow)
    r = size * 0.42
    cx, cy = size * 0.30, size * 0.22
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.16))
    return Image.composite(Image.new("RGB", (size, size), GLOW), img, glow)


HERO_BG = ((140, 92, 255), (70, 34, 190), (24, 12, 64))
HERO_GLOW = (255, 140, 200)
HERO_TIERS = [(255, 96, 110), (255, 170, 70), (255, 214, 64), (130, 222, 96)]
HERO_CARDS = [1, 2, 3, 2]


def mix(a: tuple, b: tuple, t: float) -> tuple:
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def hero_background(size: int) -> Image.Image:
    """Diagonal violet gradient with a pink glow behind the crown."""
    c1, c2, c3 = HERO_BG
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x * 0.35 + y * 0.65) / (size - 1)
            px[x, y] = mix(c1, c2, t / 0.55) if t < 0.55 else mix(c2, c3, (t - 0.55) / 0.45)
    glow = Image.new("L", (size, size), 0)
    r = size * 0.38
    cx, cy = size * 0.62, size * 0.30
    ImageDraw.Draw(glow).ellipse((cx - r, cy - r, cx + r, cy + r), fill=170)
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.14))
    return Image.composite(Image.new("RGB", (size, size), HERO_GLOW), img, glow)


def hero(size: int, scale: float = 1.0) -> Image.Image:
    """Transparent image of `size`: the three tilted rows and the crown, `scale` of the full icon."""
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    u = s * scale
    w, h, gap = u * 0.68, u * 0.135, u * 0.028
    x0 = (s - w) / 2
    top = (s - (4 * h + 3 * gap)) / 2 + u * 0.06
    font = ImageFont.truetype(FONT, round(h * 0.68))

    sh = Image.new("L", (s, s), 0)
    sd = ImageDraw.Draw(sh)
    for i in range(4):
        y = top + i * (h + gap)
        sd.rounded_rectangle((x0, y + u * 0.02, x0 + w, y + h + u * 0.02), radius=h * 0.30, fill=160)
    sh = sh.filter(ImageFilter.GaussianBlur(u * 0.02))
    img.paste((12, 0, 45, 255), (0, 0), sh)

    for i, (letter, color, cards) in enumerate(zip("SABC", HERO_TIERS, HERO_CARDS)):
        y = top + i * (h + gap)
        d.rounded_rectangle((x0, y, x0 + w, y + h), radius=h * 0.30, fill=color + (255,))
        # Light band along the top: a glossy row.
        d.rounded_rectangle((x0 + h * 0.08, y + h * 0.07, x0 + w - h * 0.08, y + h * 0.30), radius=h * 0.12, fill=mix(color, (255, 255, 255), 0.28) + (255,))
        d.text((x0 + h * 0.58, y + h * 0.53), letter, font=font, fill=(255, 255, 255, 255), anchor="mm", stroke_width=round(h * 0.05), stroke_fill=(60, 20, 70, 255))
        cw, cx = h * 0.66, x0 + h * 1.22
        for _ in range(cards):
            d.rounded_rectangle((cx, y + h * 0.17, cx + cw, y + h * 0.83), radius=cw * 0.24, fill=(255, 255, 255, 255))
            cx += cw + h * 0.14

    img = img.rotate(-6, resample=Image.BICUBIC, center=(s / 2, s / 2))
    crown = Image.open(PARTS / "crown.png").convert("RGBA")
    crown = crown.crop(crown.getbbox())
    k = u * 0.32 / max(crown.size)
    crown = crown.resize((round(crown.width * k), round(crown.height * k)), Image.LANCZOS).rotate(12, resample=Image.BICUBIC, expand=True)
    img.alpha_composite(crown, (round(s / 2 + u * 0.02), round(s / 2 - u * 0.40)))
    return img.resize((size, size), Image.LANCZOS)


def mark(size: int, box: float, mono: bool = False, shadow: bool = True) -> Image.Image:
    """Transparent image of `size` with the mark fitting in a centred square of `box` * size."""
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    span = s * box
    x0 = (s - span) / 2
    bar_h = span * 0.15
    gap = span * 0.055
    top = (s - (5 * bar_h + 4 * gap)) / 2
    font = ImageFont.truetype(FONT, round(bar_h * 0.72))

    def rect(i: int):
        left, right = BARS[i]
        y = top + i * (bar_h + gap)
        return (x0 + span * left, y, x0 + span * right, y + bar_h)

    if shadow and not mono:
        sh = Image.new("L", (s, s), 0)
        sd = ImageDraw.Draw(sh)
        for i in range(5):
            a, b, c, e = rect(i)
            sd.rounded_rectangle((a, b + span * 0.025, c, e + span * 0.025), radius=bar_h * 0.3, fill=140)
        sh = sh.filter(ImageFilter.GaussianBlur(span * 0.025))
        img.paste((0, 0, 0, 255), (0, 0), sh)

    d = ImageDraw.Draw(img)
    for i, (letter, color) in enumerate(zip(LETTERS, TIERS)):
        a, b, c, e = rect(i)
        d.rounded_rectangle((a, b, c, e), radius=bar_h * 0.3, fill=(255, 255, 255, 255) if mono else color + (255,))
        cx, cy = a + bar_h * 0.55, (b + e) / 2
        if mono:
            # Punch the letter out of the bar so it stays readable as a silhouette.
            m = Image.new("L", (s, s), 0)
            ImageDraw.Draw(m).text((cx, cy), letter, font=font, fill=255, anchor="mm")
            img.paste((0, 0, 0, 0), (0, 0), m)
        else:
            # Darker label cell at the start of the bar, like a tier list row header.
            shade = tuple(round(v * 0.80) for v in color) + (255,)
            d.rounded_rectangle((a, b, a + bar_h * 1.1, e), radius=bar_h * 0.3, corners=(True, False, False, True), fill=shade)
            d.text((cx, cy), letter, font=font, fill=(26, 20, 40, 255), anchor="mm")

    if not mono:
        for i, name in BAR_STICKERS.items():
            a, b, c, e = rect(i)
            px = round(bar_h * 1.5)
            # Centred on the end of the bar, overflowing it like a sticker.
            img.alpha_composite(sticker(name, px), (round(c - px * 0.6), round((b + e) / 2 - px * 0.55)))
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    icon = hero_background(1024).convert("RGBA")
    icon.alpha_composite(hero(1024))
    icon.convert("RGB").save(ASSETS / "icon.png")

    hero(1024, 0.80).save(ASSETS / "splash-icon.png")

    # Android adaptive icon: keep the art inside the 66% safe zone.
    hero(512, 0.66).save(ASSETS / "android-icon-foreground.png")
    hero_background(512).save(ASSETS / "android-icon-background.png")
    mark(432, 0.56, mono=True, shadow=False).save(ASSETS / "android-icon-monochrome.png")

    fav = hero_background(192).convert("RGBA")
    fav.alpha_composite(hero(192))
    fav.resize((48, 48), Image.LANCZOS).save(ASSETS / "favicon.png")


if __name__ == "__main__":
    main()
