# Day Leaf world typefaces

The 15 visual worlds use 15 distinct, locally built font derivatives in regular and bold. They are based on the bundled Glacial Indifference by Alfredo Marco Pradil; they are not claimed to be entirely unrelated or never-before-used type designs. Each has gentle custom changes to its actual glyph outlines, proportions, curvature and spacing, while retaining the readable character shapes, original Unicode coverage and two weights.

The CSS file `dist/world-fonts.css` contains all face declarations, but selects only the design world's family using `html[data-design-world]` and `--world-font`. Browsers fetch fonts only when used; there is no eager preload of every family. Other scripts and characters not covered by the original font use the existing Arial/sans-serif fallback.

Original and derivative fonts are licensed under the SIL Open Font License 1.1. The original copyright and reserved font name notice are retained. All derivatives use new family and PostScript names. Full original license: `dist/vendor/fonts/OFL.md`; a copy and derivative notice live with the derived fonts at `dist/vendor/fonts/worlds/OFL.md` and `NOTICE.txt`.

## Rebuild and verify

These commands work in an environment with Python, FontTools and Brotli already installed; no online downloads are performed.

```sh
python3 scripts/build-world-fonts.py
python3 scripts/check-world-fonts.py
python3 scripts/check-world-fonts.py --specimen /tmp/dayleaf-font-specimen.png
```

The specimen also needs Pillow. The verification checks 30 real binary WOFF2 fonts, both weights, 408 original mapped characters per face, distinct outlines, spacing bounds, clipping metrics, names, OFL attribution and the scoped CSS file. Browser-level loading and small-screen text wrapping should additionally be checked on the running site.
