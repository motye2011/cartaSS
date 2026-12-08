"""
Genera los recursos visuales de la carta de Shophi.

Requiere Pillow y numpy:
    python -m pip install pillow numpy
    python tools/make-assets.py

Lee las fotografías base de assets/ y escribe versiones con transparencia
y una textura de papel envejecido. No descarga nada de internet.
"""

from pathlib import Path
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"


def oval_mask(size, cx, cy, rx, ry, blur):
    """Máscara ovalada con borde difuso para fundir la rosa con la oscuridad."""
    mask = Image.new("L", size, 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    return mask.filter(ImageFilter.GaussianBlur(blur))


def cut_rose(source, destination, rx, ry, cy, blur, tint=None, edge=0.12, bottom_fade=0.08):
    image = Image.open(source).convert("RGBA")
    width, height = image.size

    mask = oval_mask(
        image.size,
        width / 2,
        height * cy,
        width * rx,
        height * ry,
        blur,
    )

    # La rosa pierde un poco de presencia en las esquinas, pero conserva
    # el detalle de los pétalos oscuros.
    pixels = np.asarray(image).astype(np.float32)
    luminance = pixels[:, :, :3].max(axis=2) / 255.0
    feather = np.asarray(mask).astype(np.float32) / 255.0

    # El fondo de la fotografía nunca debe llegar al borde: si lo hace,
    # el recorte se ve como un rectángulo sobre la portada oscura.
    yy, xx = np.mgrid[0:height, 0:width]
    edge_x = np.clip(np.minimum(xx, width - 1 - xx) / (width * edge), 0, 1)
    edge_y = np.clip(np.minimum(yy, height - 1 - yy) / (height * edge), 0, 1)
    frame = np.minimum(edge_x, edge_y)
    frame = frame * frame * (3 - 2 * frame)

    bottom = np.clip((1 - yy / height) / bottom_fade, 0, 1)
    bottom = bottom * bottom * (3 - 2 * bottom)

    alpha = feather * frame * bottom * (0.72 + 0.28 * np.clip(luminance * 2.1, 0, 1))
    pixels[:, :, 3] = np.clip(alpha * 255, 0, 255)

    if tint:
        pixels[:, :, 0] *= tint[0]
        pixels[:, :, 1] *= tint[1]
        pixels[:, :, 2] *= tint[2]

    result = Image.fromarray(np.clip(pixels, 0, 255).astype(np.uint8), "RGBA")
    result.save(destination, "WEBP", quality=90, method=6)
    print(f"  {destination.name}: {result.size[0]}x{result.size[1]}")


def paper_texture(destination, width=1400, height=1900):
    rng = np.random.default_rng(19)
    yy, xx = np.mgrid[0:height, 0:width]

    base = np.array([231.0, 219.0, 196.0], dtype=np.float32)

    # Manchas amplias, como humedad vieja sobre el papel.
    low = rng.normal(0, 1, (max(2, height // 30), max(2, width // 30)))
    low_image = Image.fromarray(
        np.clip((low - low.min()) / (np.ptp(low) or 1) * 255, 0, 255).astype(np.uint8),
        "L",
    ).resize((width, height), Image.Resampling.BICUBIC)
    low_image = low_image.filter(ImageFilter.GaussianBlur(38))
    mottle = (np.asarray(low_image).astype(np.float32) / 255.0 - 0.5) * 18.0

    # Grano fino del papel.
    grain = rng.normal(0, 1, (height, width)).astype(np.float32) * 3.2

    # Fibra cálida: pequeñas variaciones verticales y horizontales.
    fiber = rng.normal(0, 1, (height, width)).astype(np.float32)
    fiber = np.asarray(
        Image.fromarray(
            np.clip((fiber - fiber.min()) / (np.ptp(fiber) or 1) * 255, 0, 255).astype(np.uint8),
            "L",
        ).filter(ImageFilter.GaussianBlur(1.2))
    ).astype(np.float32)
    fiber = (fiber / 255.0 - 0.5) * 4.5

    canvas = np.empty((height, width, 3), dtype=np.float32)
    canvas[:, :, 0] = base[0] + mottle + grain + fiber * 1.2
    canvas[:, :, 1] = base[1] + mottle * 0.9 + grain + fiber
    canvas[:, :, 2] = base[2] + mottle * 0.7 + grain * 0.8 + fiber * 0.7

    # Líneas muy tenues, como el rayado de un pliego antiguo.
    canvas[::5, :, :] -= 1.6
    canvas[:, ::7, :] -= 0.8

    # Viñeta cálida en los bordes.
    nx = (xx - width / 2) / (width / 2)
    ny = (yy - height / 2) / (height / 2)
    distance = np.sqrt(nx * nx + ny * ny)
    vignette = np.clip((distance - 0.48) / 0.72, 0, 1) ** 1.5
    canvas *= (1.0 - vignette[:, :, None] * 0.13)

    paper = Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8), "RGB")

    # Manchas de té y bordes gastados.
    stains = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(stains)
    random.seed(4)
    for _ in range(18):
        x = random.randint(0, width)
        y = random.randint(0, height)
        r = random.randint(60, 230)
        draw.ellipse(
            (x - r, y - r * 0.62, x + r, y + r * 0.62),
            fill=(116, 76, 39, random.randint(5, 14)),
        )
    for _ in range(90):
        x = random.randint(0, width)
        y = random.randint(0, height)
        length = random.randint(4, 26)
        angle = random.uniform(-0.18, 0.18)
        draw.line(
            (x, y, x + length, y + length * angle),
            fill=(92, 62, 38, random.randint(5, 13)),
            width=1,
        )
    stains = stains.filter(ImageFilter.GaussianBlur(18))
    paper = Image.alpha_composite(paper.convert("RGBA"), stains).convert("RGB")

    paper.save(destination, "JPEG", quality=87, optimize=True, progressive=True)
    print(f"  {destination.name}: {width}x{height}")


def noise_tile(destination, size=180):
    rng = np.random.default_rng(3)
    noise = rng.integers(0, 256, (size, size), dtype=np.uint8)
    image = Image.fromarray(noise, "L").convert("RGBA")
    pixels = np.asarray(image).copy()
    pixels[:, :, 0] = 255
    pixels[:, :, 1] = 255
    pixels[:, :, 2] = 255
    pixels[:, :, 3] = (np.asarray(image)[:, :, 0] * 0.075).astype(np.uint8)
    Image.fromarray(pixels, "RGBA").save(destination, "PNG", optimize=True)
    print(f"  {destination.name}: {size}x{size}")


if __name__ == "__main__":
    print("Generando recursos para Carta para Shophi...")
    cut_rose(
        ASSETS / "rose-hero.webp",
        ASSETS / "rose-cover.webp",
        rx=0.50,
        ry=0.50,
        cy=0.52,
        blur=58,
        tint=(1.0, 0.98, 0.98),
    )
    cut_rose(
        ASSETS / "rose-hero.webp",
        ASSETS / "rose-close.webp",
        rx=0.52,
        ry=0.47,
        cy=0.48,
        blur=64,
        tint=(0.96, 0.92, 0.94),
    )
    cut_rose(
        ASSETS / "rose-bud.webp",
        ASSETS / "rose-bud-cut.webp",
        rx=0.34,
        ry=0.40,
        cy=0.50,
        blur=52,
        tint=(1.0, 0.97, 0.97),
    )
    paper_texture(ASSETS / "paper.jpg")
    noise_tile(ASSETS / "noise.png")
    print("Listo.")
