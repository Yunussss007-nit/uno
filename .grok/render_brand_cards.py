#!/usr/bin/env python3
"""Code-composed Baazi share card and X banner. Generative image tools were unavailable."""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SCALE = 2
FELT = np.array([14, 42, 30], np.float32)
BAIZE = np.array([27, 107, 66], np.float32)
IVORY = (246, 241, 230, 255)
BRASS = (224, 177, 90, 255)
BRASS_DIM = (168, 124, 52, 255)
CRIMSON = (214, 69, 69, 255)
INK = (36, 24, 22, 255)
SERIF = "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf"
SERIF_REG = "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"
SANS = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size * SCALE)


def felt_rgb(w: int, h: int, lamp_x: float, lamp_y: float, seed: int) -> Image.Image:
    yy, xx = np.mgrid[0:h, 0:w]
    dx = (xx - lamp_x) / w
    dy = (yy - lamp_y) / h
    r = np.sqrt(dx * dx + dy * dy)
    t = np.clip(r / 0.78, 0, 1) ** 1.05
    img = FELT * t[..., None] + BAIZE * (1 - t[..., None])
    lamp = np.exp(-(dx * dx) / 0.08 - (dy * dy) / 0.16)
    glow = np.array([255, 206, 132], np.float32)
    img = img * (1 - 0.22 * lamp[..., None]) + glow * (0.22 * lamp[..., None])
    weave = np.sin(xx * 0.41) * np.sin(yy * 0.37) * 3.2 + np.sin(xx * 0.11 + yy * 0.07) * 2.0
    img = img + weave[..., None]
    rng = np.random.default_rng(seed)
    img = img + rng.normal(0, 5.0, img.shape)
    vig = np.clip(r / 0.72, 0, 1) ** 1.35
    img = img * (1 - 0.42 * vig[..., None])
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def wood_rim(w: int, h: int, seed: int) -> Image.Image:
    yy, xx = np.mgrid[0:h, 0:w]
    rng = np.random.default_rng(seed)
    grain = np.sin(yy * 0.045 + np.sin(xx * 0.004) * 2.2) * 0.5 + 0.5
    knot = np.sin(xx * 0.02) * np.sin(yy * 0.01)
    base = np.array([78, 48, 28], np.float32)
    dark = np.array([42, 24, 14], np.float32)
    img = dark * (0.35 + 0.65 * grain[..., None]) + base * (1 - grain[..., None]) * 0.35
    img = img + knot[..., None] * 8
    img = img + rng.normal(0, 3.5, img.shape)
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def rounded_mask(w: int, h: int, inset: int, radius: int) -> Image.Image:
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle((inset, inset, w - 1 - inset, h - 1 - inset), radius=radius, fill=255)
    return m


def heart_points(cx: float, cy: float, s: float):
    pts = []
    for i in range(100):
        t = 2 * math.pi * i / 100
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx + x * s / 16.0, cy - y * s / 17.0))
    return pts


def heart(draw: ImageDraw.ImageDraw, cx: float, cy: float, s: float, fill) -> None:
    draw.polygon(heart_points(cx, cy, s), fill=fill)


def diamond(draw: ImageDraw.ImageDraw, cx: float, cy: float, s: float, fill) -> None:
    draw.polygon(
        [(cx, cy - s), (cx + s * 0.72, cy), (cx, cy + s), (cx - s * 0.72, cy)],
        fill=fill,
    )


def club(draw: ImageDraw.ImageDraw, cx: float, cy: float, s: float, fill) -> None:
    r = s * 0.42
    draw.ellipse((cx - r, cy - s * 1.02, cx + r, cy - s * 1.02 + 2 * r), fill=fill)
    draw.ellipse((cx - s * 0.86, cy - r * 0.02, cx - s * 0.86 + 2 * r, cy - r * 0.02 + 2 * r), fill=fill)
    draw.ellipse((cx + s * 0.86 - 2 * r, cy - r * 0.02, cx + s * 0.86, cy - r * 0.02 + 2 * r), fill=fill)
    draw.polygon(
        [
            (cx - s * 0.09, cy + s * 0.22),
            (cx + s * 0.09, cy + s * 0.22),
            (cx + s * 0.22, cy + s * 0.98),
            (cx - s * 0.22, cy + s * 0.98),
        ],
        fill=fill,
    )


def spade_layer(s: int, fill) -> Image.Image:
    box_w, box_h = int(s * 2.8), int(s * 3.4)
    heart_im = Image.new("RGBA", (box_w, box_h), (0, 0, 0, 0))
    ImageDraw.Draw(heart_im).polygon(heart_points(box_w / 2, box_h * 0.40, s * 0.95), fill=fill)
    sp = heart_im.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    bbox = sp.getchannel("A").getbbox()
    if bbox is None:
        return sp
    x0, _y0, x1, y1 = bbox
    cx = (x0 + x1) / 2
    ImageDraw.Draw(sp).polygon(
        [
            (cx - s * 0.11, y1 - s * 0.06),
            (cx + s * 0.11, y1 - s * 0.06),
            (cx + s * 0.30, y1 + s * 0.46),
            (cx - s * 0.30, y1 + s * 0.46),
        ],
        fill=fill,
    )
    return sp


def paste_suit(card: Image.Image, kind: str, cx: int, cy: int, s: int, fill) -> None:
    if kind == "spade":
        layer = spade_layer(s, fill)
        card.alpha_composite(layer, (int(cx - layer.width / 2), int(cy - layer.height / 2 + s * 0.05)))
        return
    d = ImageDraw.Draw(card)
    if kind == "heart":
        heart(d, cx, cy, s, fill)
    elif kind == "diamond":
        diamond(d, cx, cy, s, fill)
    elif kind == "club":
        club(d, cx, cy, s, fill)


def tight_text(text: str, fnt: ImageFont.FreeTypeFont, fill) -> Image.Image:
    probe = ImageDraw.Draw(Image.new("RGB", (4, 4)))
    bbox = probe.textbbox((0, 0), text, font=fnt)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    im = Image.new("RGBA", (max(1, tw + 4), max(1, th + 4)), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((2 - bbox[0], 2 - bbox[1]), text, font=fnt, fill=fill)
    return im


def make_pip_card(w: int, h: int, rank: str, suit: str) -> Image.Image:
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=int(w * 0.08), fill=IVORY)
    d.rounded_rectangle(
        (int(w * 0.04), int(h * 0.028), w - 1 - int(w * 0.04), h - 1 - int(h * 0.028)),
        radius=int(w * 0.055),
        outline=(206, 188, 158, 255),
        width=max(2, w // 110),
    )
    fill = CRIMSON if suit in ("heart", "diamond") else INK
    rf = ImageFont.truetype(SANS, max(18, int(w * 0.155)))
    corner = tight_text(rank, rf, fill)
    im.alpha_composite(corner, (int(w * 0.09), int(h * 0.06)))
    rot = corner.rotate(180, expand=True, resample=Image.Resampling.BICUBIC)
    im.alpha_composite(rot, (w - rot.width - int(w * 0.09), h - rot.height - int(h * 0.055)))
    paste_suit(im, suit, w // 2, int(h * 0.56), int(min(w, h) * 0.2), fill)
    return im


def make_back(w: int, h: int) -> Image.Image:
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=int(w * 0.08), fill=(12, 54, 36, 255))
    d.rounded_rectangle(
        (int(w * 0.07), int(h * 0.05), w - 1 - int(w * 0.07), h - 1 - int(h * 0.05)),
        radius=int(w * 0.05),
        outline=BRASS,
        width=max(3, w // 36),
    )
    diamond(d, w / 2, h / 2, min(w, h) * 0.2, BRASS)
    diamond(d, w / 2, h / 2, min(w, h) * 0.09, CRIMSON)
    return im


def make_shed_card(w: int, h: int) -> Image.Image:
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=int(w * 0.08), fill=CRIMSON)
    d.rounded_rectangle(
        (int(w * 0.055), int(h * 0.04), w - 1 - int(w * 0.055), h - 1 - int(h * 0.04)),
        radius=int(w * 0.05),
        outline=IVORY,
        width=max(3, w // 40),
    )
    rf = ImageFont.truetype(SERIF, int(w * 0.46))
    big = tight_text("7", rf, IVORY)
    im.alpha_composite(big, ((w - big.width) // 2, (h - big.height) // 2 - int(h * 0.02)))
    small = tight_text("7", ImageFont.truetype(SANS, max(16, w // 8)), IVORY)
    im.alpha_composite(small, (int(w * 0.12), int(h * 0.07)))
    rot = small.rotate(180, expand=True, resample=Image.Resampling.BICUBIC)
    im.alpha_composite(rot, (w - rot.width - int(w * 0.12), h - rot.height - int(h * 0.07)))
    return im


def brass_coin(d: int) -> Image.Image:
    im = Image.new("RGBA", (d, d), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    dr.ellipse((1, 1, d - 2, d - 2), fill=(150, 108, 46, 255))
    dr.ellipse((int(d * 0.08), int(d * 0.08), int(d * 0.92), int(d * 0.92)), fill=BRASS)
    dr.ellipse(
        (int(d * 0.2), int(d * 0.2), int(d * 0.8), int(d * 0.8)),
        outline=BRASS_DIM,
        width=max(2, d // 16),
    )
    diamond(dr, d / 2, d / 2, d * 0.14, (128, 40, 40, 255))
    dr.arc(
        (int(d * 0.22), int(d * 0.16), int(d * 0.62), int(d * 0.5)),
        200,
        340,
        fill=(255, 236, 196, 200),
        width=max(2, d // 14),
    )
    return im


def paste_rot(base: Image.Image, im: Image.Image, cx: float, cy: float, angle: float, shadow: int = 10) -> None:
    cx, cy = cx * SCALE, cy * SCALE
    rot = im.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    alpha = rot.getchannel("A")
    shade = Image.new("RGBA", rot.size, (0, 0, 0, 0))
    ink = Image.new("RGBA", rot.size, (0, 0, 0, 150))
    ink.putalpha(alpha.point(lambda a: min(150, a)))
    shade.alpha_composite(ink)
    shade = shade.filter(ImageFilter.GaussianBlur(max(2, int(shadow * SCALE / 3))))
    base.alpha_composite(shade, (int(cx - rot.width / 2 + 4 * SCALE), int(cy - rot.height / 2 + 7 * SCALE)))
    base.alpha_composite(rot, (int(cx - rot.width / 2), int(cy - rot.height / 2)))


def text_width(text: str, fnt: ImageFont.FreeTypeFont, spacing: float) -> float:
    d = ImageDraw.Draw(Image.new("RGB", (4, 4)))
    return sum(d.textlength(ch, font=fnt) for ch in text) + spacing * (len(text) - 1)


def draw_tracked(base, text, fnt, x, y, fill, spacing, shadow=6):
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cursor = x
    for ch in text:
        d.text((cursor, y), ch, font=fnt, fill=fill)
        cursor += d.textlength(ch, font=fnt) + spacing
    alpha = layer.getchannel("A")
    bbox = alpha.getbbox()
    shade = Image.new("RGBA", base.size, (6, 16, 10, 0))
    shade.putalpha(alpha.point(lambda a: min(180, int(a * 0.9))))
    shade = shade.filter(ImageFilter.GaussianBlur(max(1, shadow * SCALE / 3)))
    base.alpha_composite(shade, (0, int(2 * SCALE)))
    base.alpha_composite(layer)
    return bbox


def brass_frame(base: Image.Image, inset: int, radius: int, width: int) -> None:
    d = ImageDraw.Draw(base)
    inset *= SCALE
    radius *= SCALE
    width *= SCALE
    w, h = base.size
    d.rounded_rectangle((inset, inset, w - 1 - inset, h - 1 - inset), radius=radius, outline=BRASS, width=width)
    gap = width + 3 * SCALE
    d.rounded_rectangle(
        (inset + gap, inset + gap, w - 1 - inset - gap, h - 1 - inset - gap),
        radius=max(4, radius - gap),
        outline=BRASS_DIM,
        width=max(SCALE, width // 3),
    )


def corner_diamonds(base: Image.Image, inset: int) -> None:
    d = ImageDraw.Draw(base)
    w, h = base.size
    s = 6 * SCALE
    pts = [
        (inset * SCALE + 16 * SCALE, inset * SCALE + 16 * SCALE),
        (w - inset * SCALE - 16 * SCALE, inset * SCALE + 16 * SCALE),
        (inset * SCALE + 16 * SCALE, h - inset * SCALE - 16 * SCALE),
        (w - inset * SCALE - 16 * SCALE, h - inset * SCALE - 16 * SCALE),
    ]
    for x, y in pts:
        diamond(d, x, y, s, BRASS)


def build_og() -> Image.Image:
    W, H = 1200 * SCALE, 630 * SCALE
    base = wood_rim(W, H, 3)
    felt = felt_rgb(W, H, W * 0.5, H * 0.42, 11)
    mask = rounded_mask(W, H, 22 * SCALE, 18 * SCALE)
    base.paste(felt, (0, 0), mask)
    d = ImageDraw.Draw(base)
    d.rounded_rectangle(
        (22 * SCALE, 22 * SCALE, W - 1 - 22 * SCALE, H - 1 - 22 * SCALE),
        radius=18 * SCALE,
        outline=BRASS,
        width=3 * SCALE,
    )
    brass_frame(base, 40, 10, 3)
    corner_diamonds(base, 48)

    cw, ch = 156 * SCALE, 218 * SCALE
    cards = {
        "as": make_pip_card(cw, ch, "A", "spade"),
        "kh": make_pip_card(cw, ch, "K", "heart"),
        "10d": make_pip_card(cw, ch, "10", "diamond"),
        "back": make_back(int(cw * 0.92), int(ch * 0.92)),
        "seven": make_shed_card(int(cw * 0.96), int(ch * 0.96)),
    }
    # Clear of the centered lockup (roughly x 380–820, y 200–430).
    paste_rot(base, cards["back"], 132, 250, -14)
    paste_rot(base, cards["as"], 214, 345, -4)
    paste_rot(base, cards["10d"], 300, 455, 9)
    paste_rot(base, cards["kh"], 1048, 300, 12)
    paste_rot(base, cards["seven"], 900, 455, -7)
    paste_rot(base, brass_coin(62 * SCALE), 560, 530, 8, shadow=5)
    paste_rot(base, brass_coin(48 * SCALE), 628, 548, -10, shadow=5)

    title_f = font(SERIF, 112)
    sub_f = font(SERIF_REG, 30)
    title, sub = "Baazi", "Turup Chaal & UNO"
    tw = text_width(title, title_f, 3 * SCALE)
    sw = text_width(sub, sub_f, 1.2 * SCALE)
    tb = draw_tracked(base, title, title_f, (W - tw) / 2, 208 * SCALE, BRASS, 3 * SCALE, shadow=6)
    rule_w = 200 * SCALE
    yrule = 340 * SCALE
    d.line(((W - rule_w) / 2, yrule, (W + rule_w) / 2, yrule), fill=BRASS, width=2 * SCALE)
    diamond(d, W / 2, yrule, 6 * SCALE, BRASS)
    sb = draw_tracked(base, sub, sub_f, (W - sw) / 2, 362 * SCALE, IVORY, 1.2 * SCALE, shadow=4)
    print("og title bbox", tb, "sub bbox", sb, "canvas", W, H)
    return base.convert("RGB")


def build_banner() -> Image.Image:
    W, H = 1200 * SCALE, 264 * SCALE
    base = felt_rgb(W, H, W * 0.78, H * 0.28, 19)
    brass_frame(base, 12, 8, 2)
    cw, ch = 96 * SCALE, 134 * SCALE
    cards = {
        "as": make_pip_card(cw, ch, "A", "spade"),
        "back": make_back(cw, ch),
        "seven": make_shed_card(cw, ch),
    }
    paste_rot(base, cards["back"], 820, 112, -8)
    paste_rot(base, cards["as"], 980, 108, 1)
    paste_rot(base, cards["seven"], 1132, 116, 10)
    paste_rot(base, brass_coin(40 * SCALE), 700, 72, 4, shadow=4)

    title_f = font(SERIF, 64)
    sub_f = font(SERIF_REG, 22)
    title, sub = "Baazi", "Turup Chaal & UNO"
    tw = text_width(title, title_f, 2 * SCALE)
    sw = text_width(sub, sub_f, 1.0 * SCALE)
    x = 52 * SCALE
    tb = draw_tracked(base, title, title_f, x, 36 * SCALE, BRASS, 2 * SCALE, shadow=4)
    d = ImageDraw.Draw(base)
    yrule = 112 * SCALE
    d.line((x, yrule, x + int(max(tw, sw) * 0.62), yrule), fill=BRASS, width=2 * SCALE)
    diamond(d, x + 14 * SCALE, yrule, 4.5 * SCALE, CRIMSON)
    sb = draw_tracked(base, sub, sub_f, x, 124 * SCALE, IVORY, 1.0 * SCALE, shadow=3)
    print("banner title bbox", tb, "sub bbox", sb, "canvas", W, H, "right-half", W / 2, "bottom-fifth", H * 0.8)
    return base.convert("RGB")


def main() -> None:
    out = Path("/workspace/.grok")
    og = build_og().resize((1200, 630), Image.Resampling.LANCZOS)
    og.save(out / "og-render.png", "PNG")
    ban = build_banner().resize((1200, 264), Image.Resampling.LANCZOS)
    ban.save(out / "banner-render.png", "PNG")
    print("rendered", og.size, ban.size)


if __name__ == "__main__":
    main()
