"""1200x900 (4:3) reaction photos: crop the browser chrome if there is one,
then fit the picture whole and back it with a blurred copy of itself.

Several of these are phone screenshots with a Safari address bar at the
bottom. The bar itself is not flat enough to find by brightness (it holds
text), but the hairline strip just above it is: a few rows of almost no
horizontal variation, which no part of a photograph has. That strip is the
cut line."""
import glob, os, sys
from PIL import Image, ImageFilter, ImageStat

W, H = 1200, 900
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

FLAT = 12      # row stddev below this is a solid UI strip, not photography
RUN = 3        # consecutive flat rows needed

# Only these five are screenshots. The strip test alone also fires on the two
# near-black photos, where whole bands of the picture are flat, so the list
# decides who gets tested and the test decides where to cut.
SCREENSHOTS = {'mouth-open-1', 'open-palm-1', 'open-palm-3', 'smile-1', 'surprised'}


def chrome_height(im):
    g = im.convert('L')
    w, h = g.size
    std = [ImageStat.Stat(g.crop((0, y, w, y + 1))).stddev[0] for y in range(h)]
    cut = 0
    for y in range(h - 1, int(h * 0.75) - 1, -1):
        if all(std[k] < FLAT for k in range(y, min(h, y + RUN))):
            cut = h - y
    return cut if h * 0.04 < cut < h * 0.25 else 0


for src in sorted(glob.glob('src20/*.src.*')):
    name = os.path.basename(src).split('.src.')[0]
    im = Image.open(src).convert('RGB')
    cut = chrome_height(im) if name in SCREENSHOTS else 0
    if cut:
        im = im.crop((0, 0, im.width, im.height - cut))
    # Background: the same photo blown up past the frame and blurred, so a
    # picture that is not 4:3 keeps its own colours around it instead of bars.
    scale = max(W / im.width, H / im.height) * 1.25
    bg = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
    bg = bg.crop(((bg.width - W) // 2, (bg.height - H) // 2,
                  (bg.width - W) // 2 + W, (bg.height - H) // 2 + H))
    bg = bg.filter(ImageFilter.GaussianBlur(28))
    fit = min(W / im.width, H / im.height)
    fg = im.resize((round(im.width * fit), round(im.height * fit)), Image.LANCZOS)
    bg.paste(fg, ((W - fg.width) // 2, (H - fg.height) // 2))
    bg.save(os.path.join(OUT, name + '.jpg'), quality=88, optimize=True)
    print(f'{name:16} -> {im.width}x{im.height}  chrome cut={cut}')
