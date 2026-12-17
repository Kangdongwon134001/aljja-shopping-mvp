"""Build PWA icons from the Aljja mark. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]

def make_icon(size):
    canvas = Image.new("RGB", (1024, 1024), "#204b3b")
    draw = ImageDraw.Draw(canvas)
    scale = 1024 / 64
    def line(points, width=3.2):
        coords = [(round(x * scale), round(y * scale)) for x, y in points]
        draw.line(coords, fill="#f2d17e", width=round(width * scale), joint="curve")
        r = width * scale / 2
        for x, y in (coords[0], coords[-1]):
            draw.ellipse((x-r, y-r, x+r, y+r), fill="#f2d17e")
    line([(14, 27), (50, 27), (46, 50), (18, 50), (14, 27)])
    line([(22, 27), (30, 14)])
    line([(42, 27), (34, 14)])
    for x in (25, 32, 39):
        line([(x, 34), (x, 43)])
    canvas.resize((size, size), Image.Resampling.LANCZOS).save(ROOT / "public" / f"icon-{size}.png", optimize=True)

if __name__ == "__main__":
    for dimension in (192, 512):
        make_icon(dimension)

