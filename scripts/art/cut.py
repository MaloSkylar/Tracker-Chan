import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

W, H = 600, 760          # output canvas
FACE_W, EYE_Y = 230, 330 # where the face lands

CFG = json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'cfg.json')))

def cut(sheet, e):
    im = Image.open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'source', f'{sheet}.png')).convert('RGB')
    x0, y0, x1, y1 = e['crop']
    a = np.asarray(im.crop((x0, y0, x1, y1))).astype(np.int16)
    h, w, _ = a.shape
    # background = near-white pixels connected to the crop's top/left/right edges
    white = (a.min(axis=2) > 232) & ((a.max(axis=2) - a.min(axis=2)) < 18)
    lab, _ = ndimage.label(white)
    edge = set(np.unique(np.concatenate([lab[0, :], lab[:, 0], lab[:, -1], lab[-1, :]]))) - {0}
    bg = np.isin(lab, list(edge))
    alpha = (~bg).astype(np.uint8) * 255
    # cut away neighbouring figures
    m = Image.fromarray(alpha)
    d = ImageDraw.Draw(m)
    for poly in e.get('exclude', []):
        d.polygon([(px - x0, py - y0) for px, py in poly], fill=0)
    alpha = np.asarray(m) > 0
    if e.get('mask'):
        mm = Image.new('L', (w, h), 0)
        ImageDraw.Draw(mm).polygon([(px - x0, py - y0) for px, py in e['mask']], fill=255)
        inside = np.asarray(mm) > 0
        # white areas that reach outside the outline are background too
        wl, _ = ndimage.label(white)
        outside_ids = set(np.unique(wl[~inside])) - {0}
        alpha = alpha & inside & ~np.isin(wl, list(outside_ids))
    # keep only the figure that contains the face
    lab, _ = ndimage.label(alpha)
    cx, ey = e['cx'] - x0, e['eye'] - y0
    keep = lab[int(ey), int(cx)]
    if keep: alpha = lab == keep
    # peel white halo (sticker outlines, antialiased background) off the edge
    lo, sat = (238, 12) if e.get('strict') else (188, 40)
    whitish = (a.min(axis=2) > lo) & ((a.max(axis=2) - a.min(axis=2)) < sat)
    for _ in range(14):
        edge_px = alpha & ~ndimage.binary_erosion(alpha)
        peel = edge_px & whitish
        if not peel.any(): break
        alpha = alpha & ~peel
    if e.get('holes'):
        # white pockets between strands of hair, outside a protected core (face, blouse, hair clip)
        px0, py0, px1, py1 = e['holes']
        core = np.zeros_like(alpha); core[max(0, py0 - y0):py1 - y0, max(0, px0 - x0):px1 - x0] = True
        wl, n = ndimage.label(whitish & alpha)
        sizes = ndimage.sum(np.ones_like(wl), wl, range(1, n + 1))
        for i, sz in enumerate(sizes, 1):
            comp = wl == i
            if sz >= 12 and not (comp & core).any(): alpha = alpha & ~comp
    lab, _ = ndimage.label(alpha)
    keep = lab[int(ey), int(cx)]
    if keep: alpha = lab == keep
    am = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
    rgba = Image.fromarray(a.astype(np.uint8)).convert('RGBA')
    rgba.putalpha(am)
    s = FACE_W / e['fw']
    big = rgba.resize((round(w * s), round(h * s)), Image.LANCZOS)
    big = big.filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.alpha_composite(big, (round(W / 2 - cx * s), round(EYE_Y - ey * s)) if True else (0, 0)) if False else None
    ox, oy = round(W / 2 - cx * s), round(EYE_Y - ey * s)
    out.paste(big, (ox, oy), big)
    # soft fade at the bottom so busts and floating heads end the same way
    fade = np.ones((H,), np.float32)
    f0, f1 = e.get('fade', [600, 760])
    fade[f0:f1] = np.linspace(1, 0, f1 - f0); fade[f1:] = 0
    arr = np.asarray(out).copy()
    arr[..., 3] = (arr[..., 3] * fade[:, None]).astype(np.uint8)
    return Image.fromarray(arr)

for sheet, exprs in CFG.items():
    for name, e in exprs.items():
        cut(sheet, e).save(f'/tmp/art-out/{sheet}-{name}.png')

# contact sheet on a coloured panel
names = ['neutral', 'happy', 'flustered', 'worried', 'proud']
sheet = Image.new('RGB', (W * 5 // 2, H * 3 // 2), (42, 30, 79))
for r, s in enumerate(CFG):
    for c, n in enumerate(names):
        p = Image.open(f'/tmp/art-out/{s}-{n}.png').resize((W // 2, H // 2), Image.LANCZOS)
        sheet.paste(p, (c * W // 2, r * H // 2), p)
sheet.save('/tmp/art-out/contact.png')
