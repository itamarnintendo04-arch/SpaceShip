# SpaceShip TV: the 320x180 banner the Android TV home screen shows for the app.
# Built from the app icon + the name, on the game's dark background. Run after `cap add android`.
import os, glob
from PIL import Image, ImageDraw, ImageFont

OUT = 'android/app/src/main/res/drawable'
BG = (5, 2, 26)
W, H = 320, 180

img = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(img)
# a soft glow band
for i in range(H):
    t = i / H
    d.line([(0, i), (W, i)], fill=(int(5 + 18 * t), int(2 + 6 * t), int(26 + 40 * t)))

# the ship icon on the left (transparent PNG), from the dev/TV icon
icon = None
for p in ['assets/icon-foreground.png', 'assets/icon-only.png', 'assets/dev/icon-foreground.png', 'assets/dev/icon-only.png']:
    if os.path.exists(p):
        icon = Image.open(p).convert('RGBA'); break
if icon:
    s = 132
    icon = icon.resize((s, s), Image.LANCZOS)
    img.paste(icon, (16, (H - s) // 2), icon)

def font(size):
    for p in glob.glob('/usr/share/fonts/**/*.ttf', recursive=True):
        n = p.lower()
        if 'bold' in n and ('dejavusans' in n or 'liberationsans' in n or 'arial' in n):
            try: return ImageFont.truetype(p, size)
            except Exception: pass
    for p in glob.glob('/usr/share/fonts/**/*.ttf', recursive=True):
        try: return ImageFont.truetype(p, size)
        except Exception: pass
    return ImageFont.load_default()

d.text((158, 62), 'SpaceShip', font=font(29), fill=(255, 255, 255))
d.text((158, 98), 'TV', font=font(40), fill=(167, 139, 250))

os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, 'banner.png'))
print('TV banner written to', os.path.join(OUT, 'banner.png'))
