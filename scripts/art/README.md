# Character art pipeline

`source/` holds the expression sheets generated for each character. `cut.py` cuts each expression out
of its sheet using the boxes and outlines in `cfg.json`. For each one it removes the white background,
lines the faces up on a 600×760 canvas and fades out the bottom edge.

    pip install numpy scipy pillow
    python3 scripts/art/cut.py      # writes PNGs and a contact sheet to /tmp/art-out

Then convert each PNG to WebP into `assets/characters/<personality>/<expression>.webp`. Those files are
registered in `src/characters/art.ts`.
