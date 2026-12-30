#!/usr/bin/env python3
"""Build Day Leaf's OFL-derived world faces from the bundled original WOFF2.
Requires FontTools and Brotli. No network access or external font is needed.
The gentle, deterministic outline transforms are applied to every mapped glyph,
and pair spacing plus mark anchors follow the same geometry.
"""
from pathlib import Path
from math import sin, pi
import json
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "dist/vendor/fonts"
DEST = SOURCE / "worlds"
# world, family, width, vertical height, slant, horizontal bow, vertical bow,
# taper, tracking (units per em). Changes are modest for small-screen legibility.
WORLD_FONTS = [
    ("emerald-glass", "Vein Sans",    1.005, 1.005, 0.004,  0.006, 0.002,  0.006, 0.003),
    ("light-prism", "Prismata",       1.045, 1.015, 0.012, -0.003, 0.000, -0.005, 0.006),
    ("obsidian-observatory", "Orbit Soft", 1.065, 0.985, 0.000, 0.004, 0.005, -0.004, 0.008),
    ("jade-dominoes", "Jadecut",      0.965, 1.010, 0.000, -0.005, -0.002, 0.015, 0.002),
    ("magnetic-desk", "Magnetica",    0.975, 1.020, 0.029,  0.001, 0.003, -0.006, 0.003),
    ("secret-drawer", "Drawer Sans",  1.015, 0.995, 0.000, -0.004, 0.001,  0.006, 0.009),
    ("ink-garden", "Inkbud",          1.000, 1.010, 0.035,  0.006, 0.004, -0.005, 0.002),
    ("leaf-leather", "Softgrain",     1.055, 0.990, 0.003,  0.005, 0.006,  0.000, 0.004),
    ("paper-theatre", "Papercurve",   0.995, 1.015, 0.005, -0.008, 0.003,  0.008, 0.008),
    ("living-book", "Pagefold",       0.985, 0.995, 0.018, -0.003, 0.005,  0.003, 0.006),
    ("silk-current", "Silkline",      1.015, 1.025, 0.026,  0.007, 0.001, -0.003, 0.006),
    ("emerald-stitch", "Threadform",  0.970, 0.985, 0.002,  0.005, -0.004, 0.009, 0.005),
    ("pearl-garden", "Pearlform",     1.075, 1.000, 0.000,  0.006, 0.005, -0.005, 0.007),
    ("botanical-porcelain", "Glaze",  1.035, 1.025, 0.001, -0.005, -0.001, 0.006, 0.004),
    ("pressed-nature", "Fernprint",   1.005, 0.990, 0.014, -0.007, 0.003,  0.007, 0.005),
]
RENAME_IDS = {1,2,3,4,5,6,10,16,17,18,20,21,22,25}

def derivative(original, params, weight):
    world, family, sx, sy, slant, bow, ybow, taper, tracking = params
    font = TTFont(original, recalcTimestamp=False)
    em = font["head"].unitsPerEm
    cap = font["OS/2"].sCapHeight or int(em * .73)
    advance = font["hmtx"].metrics.copy()

    def point(p):
        if p is None: return None
        x,y = p
        t = max(-.5,min(1.5,y/cap))
        # Mild curvature, not a distortion of the letter's basic construction.
        # The baseline stays fixed, and accent marks follow the same transformation.
        bend = sin(pi*t)
        return (round(x*(sx+taper*(t-.5))+slant*y+bow*em*bend),
                round(y*sy+ybow*em*bend))

    glyphset = font.getGlyphSet()
    built = {}
    for name in font.getGlyphOrder():
        rec = DecomposingRecordingPen(glyphset)
        glyphset[name].draw(rec)
        pen = TTGlyphPen(None)
        for command, points in rec.value:
            if command in ("moveTo","lineTo","qCurveTo","curveTo"):
                getattr(pen,command)(*(point(v) for v in points))
            else:
                getattr(pen,command)(*points)
        built[name]=pen.glyph()

    glyf=font["glyf"]
    for name,glyph in built.items(): glyf[name]=glyph
    for name,glyph in built.items():
        glyph.recalcBounds(glyf)
        old_width,old_lsb=advance[name]
        width=0 if old_width==0 else max(1,round(old_width*sx+tracking*em))
        lsb=getattr(glyph,"xMin",round(old_lsb*sx))
        font["hmtx"].metrics[name]=(width,lsb)
    # Original bytecode hints describe the unmodified outlines.
    # The new gentle outlines are rendered unhinted by the browser's font engine.
    for tag in ("fpgm","prep","cvt "):
        if tag in font: del font[tag]
    font["maxp"].maxSizeOfInstructions=0
    # Pair positions and combining mark attachments are retained and adjusted.
    visited=set()
    def layout(obj):
        if obj is None or isinstance(obj,(str,int,float,bytes,bool)):return
        oid=id(obj)
        if oid in visited:return
        visited.add(oid)
        if isinstance(obj,dict):
            for v in obj.values():layout(v)
        elif isinstance(obj,(tuple,list)):
            for v in obj:layout(v)
        elif hasattr(obj,"__dict__"):
            if hasattr(obj,"XCoordinate") and hasattr(obj,"YCoordinate"):
                obj.XCoordinate,obj.YCoordinate=point((obj.XCoordinate,obj.YCoordinate))
            for key,factor in (("XAdvance",sx),("XPlacement",sx),("YAdvance",sy),("YPlacement",sy)):
                v=getattr(obj,key,None)
                if isinstance(v,(float,int)):setattr(obj,key,round(v*factor))
            for v in vars(obj).values():layout(v)
    if "GPOS" in font:layout(font["GPOS"].table)
    os2=font["OS/2"]
    os2.sxHeight=point((0,os2.sxHeight))[1]
    os2.sCapHeight=point((0,os2.sCapHeight))[1]
    os2.xAvgCharWidth=round(os2.xAvgCharWidth*sx+tracking*em)
    # Keep the original typo line metrics for consistent layout, but expand
    # Windows clipping metrics to the actual transformed outline extrema.
    ymax=max(getattr(g,"yMax",0) for g in built.values())
    ymin=min(getattr(g,"yMin",0) for g in built.values())
    os2.usWinAscent=max(os2.usWinAscent,ymax)
    os2.usWinDescent=max(os2.usWinDescent,-ymin)
    if "post" in font:font["post"].italicAngle=0
    ps=family.replace(" ","")+"-"+weight
    values={1:family,2:weight,3:"Day Leaf;2026;"+ps,4:family+" "+weight,
            5:"Version 1.000; Day Leaf OFL derivative",6:ps,
            10:"Day Leaf world typeface derived from Glacial Indifference by Alfredo Marco Pradil; modified outlines and metrics; SIL OFL 1.1.",
            16:family,17:weight,18:family+" "+weight,20:ps,21:family,22:weight,25:family.replace(" ","")}
    # Replace all matching family/style identifiers, including any platform-specific
    # records. Copyright, original designer and original OFL strings stay intact.
    names=font["name"]
    for record in list(names.names):
        if record.nameID in RENAME_IDS:
            names.setName(values[record.nameID],record.nameID,record.platformID,record.platEncID,record.langID)
    for name_id in (1,2,3,4,5,6,10,16,17):
        names.setName(values[name_id],name_id,3,1,0x409)
    # Mark regular/bold explicitly and retain all Unicode mapping and substitutions.
    font.flavor="woff2"
    return font

def main():
    DEST.mkdir(parents=True,exist_ok=True)
    license_text=(SOURCE/"OFL.md").read_text(encoding="utf-8")
    (DEST/"OFL.md").write_text(license_text,encoding="utf-8")
    (DEST/"NOTICE.txt").write_text(
        "Day Leaf world typefaces: modified derivatives of Glacial Indifference.\n"
        "Original copyright 2021 Alfredo Marco Pradil (https://hanken.co/).\n"
        "The original font's internal copyright and reserved name notice are retained.\n"
        "All derivative families have new names; distributed under SIL OFL 1.1.\n"
        "Derived modifications: gentle outline curvature, proportions, tracking and spacing.\n"
        "See OFL.md and scripts/build-world-fonts.py.\n",encoding="utf-8")
    css=["/* Day Leaf world typefaces: locally built OFL derivatives. No remote requests. */"]
    manifest=[]
    for params in WORLD_FONTS:
        world,family,*shape=params
        for weight,num in (("Regular",400),("Bold",700)):
            name=family.replace(" ","")+"-"+weight+".woff2"
            target=DEST/name
            f=derivative(SOURCE/("GlacialIndifference-"+weight+".woff2"),params,weight)
            f.save(target)
            f.close()
            css.append("@font-face{font-family:'"+family+"';src:url('vendor/fonts/worlds/"+name+"') format('woff2');font-style:normal;font-weight:"+str(num)+";font-display:swap}")
            manifest.append({"world":world,"family":family,"weight":num,"file":name,"shape":shape})
    # A declaration alone does not fetch a font. Each active HTML world selects
    # the chosen family; all other worlds remain unused until switched.
    for world,family,*_ in WORLD_FONTS:
        css.append("html[data-design-world='"+world+"']{--world-font:'"+family+"';--sans:var(--world-font),'Glacial Indifference',Arial,sans-serif;--serif:var(--sans);font-family:var(--sans)}")
    (ROOT/"dist/world-fonts.css").write_text("\n".join(css)+"\n",encoding="utf-8")
    (DEST/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
    print(f"Generated {len(manifest)} world faces; {sum((DEST/f['file']).stat().st_size for f in manifest):,} bytes total.")

if __name__=="__main__":main()
