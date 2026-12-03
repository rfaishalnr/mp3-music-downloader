from pathlib import Path
from PIL import Image, ImageDraw

SIZE = 1024
OUT = Path(__file__).parent / "assets"
OUT.mkdir(exist_ok=True)

# Gradasi diagonal cyan ke ungu
base = Image.new("RGBA", (SIZE, SIZE))
px = base.load()
c1, c2 = (34, 211, 238), (124, 58, 237)
for y in range(SIZE):
    for x in range(SIZE):
        t = (x + y) / (2 * SIZE)
        px[x, y] = tuple(int(c1[i] * (1 - t) + c2[i] * t) for i in range(3)) + (255,)

# Sudut membulat
mask = Image.new("L", (SIZE, SIZE), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, SIZE - 1, SIZE - 1), radius=220, fill=255)
icon = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
icon.paste(base, (0, 0), mask)

# Simbol not musik putih
d = ImageDraw.Draw(icon)
white = (255, 255, 255, 255)
d.ellipse((230, 600, 470, 820), fill=white)          # kepala not kiri
d.ellipse((560, 500, 800, 720), fill=white)          # kepala not kanan
d.rectangle((430, 280, 500, 710), fill=white)        # batang kiri
d.rectangle((760, 180, 830, 610), fill=white)        # batang kanan
d.polygon([(430, 280), (830, 180), (830, 300), (430, 400)], fill=white)  # balok penghubung

icon.save(OUT / "icon.png")
icon.save(OUT / "icon.ico",
          sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
print("Logo dibuat di folder assets/")