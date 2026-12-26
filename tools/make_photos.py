"""Make the web copies listed in data/sightings.json.

    python3 tools/make_photos.py FOLDER [FOLDER ...]

FOLDERs hold the original photos. Originals are only read, never changed.
Photos that already have web copies are skipped; delete a copy to remake it.
Each photo gets photos/<file>.jpg (up to 2048 px) and photos/<file>-small.jpg
(800 px), both watermarked and without camera or location data.
"mark_at" moves the watermark: [right edge, baseline] as fractions of the photo.
"crop" is [centre x, centre y, width] on a 480 x 320 frame.
"""
import json, os, sys
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageCms
import io
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = ["/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", "arialbd.ttf", "Arial Bold.ttf"]
MARK = "© Megan Taylor"

def font(px):
    for f in FONTS:
        try: return ImageFont.truetype(f, px)
        except OSError: pass
    return ImageFont.load_default(px)

def watermark(im, spot=None):
    px = max(15, round(im.width * .022)); pad = round(px * .9); f = font(px)
    shade = Image.new("RGBA", im.size); text = Image.new("RGBA", im.size)
    at = (round(im.width * spot[0]), round(im.height * spot[1])) if spot else (im.width - pad, im.height - pad)
    ImageDraw.Draw(shade).text(at, MARK, font=f, anchor="rs", fill=(0, 0, 0, 190))
    ImageDraw.Draw(text).text(at, MARK, font=f, anchor="rs", fill=(255, 255, 255, 190))
    out = Image.alpha_composite(im.convert("RGBA"), shade.filter(ImageFilter.GaussianBlur(px / 7)))
    return Image.alpha_composite(out, text).convert("RGB")

def load(path):
    im = Image.open(path); icc = im.info.get("icc_profile"); im = ImageOps.exif_transpose(im)
    if icc and im.mode == "RGB":
        im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile("sRGB"))
    return im.convert("RGB")

def find(name, folders):
    for d in folders:
        p = os.path.join(d, name)
        if os.path.exists(p): return p

def make(job):
    src, p = job
    im = load(src)
    if "crop" in p:
        k = im.width / 480; x, y, w = (v * k for v in p["crop"]); h = min(w * 2 / 3, im.height); w = min(w, im.width)
        l = min(max(x - w / 2, 0), im.width - w); t = min(max(y - h / 2, 0), im.height - h)
        im = im.crop(tuple(map(round, (l, t, l + w, t + h))))
    g = p.get("brighten", 1)
    if g != 1: im = im.point(lambda v: round(255 * (v / 255) ** (1 / g)))
    for suffix, size, q in (("", 2048, 84), ("-small", 800, 80)):
        c = im.copy(); c.thumbnail((size, size), Image.LANCZOS)
        watermark(c, p.get("mark_at")).save(os.path.join(ROOT, "photos", p["file"] + suffix + ".jpg"), quality=q, progressive=True)
    return p["file"]

if __name__ == "__main__":
    data = json.load(open(os.path.join(ROOT, "data/sightings.json"), encoding="utf-8"))
    jobs = []
    for p in (p for s in data for p in s["photos"]):
        done = all(os.path.exists(os.path.join(ROOT, "photos", p["file"] + e + ".jpg")) for e in ("", "-small"))
        src = find(p["original"], sys.argv[1:])
        if src and not done: jobs.append((src, p))
    with Pool() as pool:
        for i, name in enumerate(pool.imap_unordered(make, jobs), 1): print(i, "of", len(jobs), name)
