#!/usr/bin/env python3
"""Check every derived font against the bundled original. Optional visual specimen."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse,json,hashlib,re
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen
ROOT=Path(__file__).resolve().parents[1]; FONTS=ROOT/"dist/vendor/fonts"; OUT=FONTS/"worlds"
MAN=json.loads((OUT/"manifest.json").read_text())
def digest(data):return hashlib.sha256(data).hexdigest()
def outline(font,c):
    glyph=font.getBestCmap()[ord(c)];pen=RecordingPen();font.getGlyphSet()[glyph].draw(pen);return repr(pen.value)
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--specimen",type=Path);args=ap.parse_args()
    assert len(MAN)==30 and len({m["world"] for m in MAN})==15 and len({m["family"] for m in MAN})==15
    assert (OUT/"OFL.md").read_bytes()==(FONTS/"OFL.md").read_bytes()
    css=(ROOT/"dist/world-fonts.css").read_text()
    assert css.count("@font-face")==30 and css.count("--world-font:")==15 and "http:" not in css and "https:" not in css
    binary=set();outlines={400:set(),700:set()};names=set()
    rows=[]
    with TemporaryDirectory() as tmp:
        for m in MAN:
            weight="Regular" if m["weight"]==400 else "Bold"
            original=TTFont(FONTS/("GlacialIndifference-"+weight+".woff2"))
            font=TTFont(OUT/m["file"])
            assert font.getBestCmap()==original.getBestCmap(),m
            assert len(font.getGlyphOrder())==len(original.getGlyphOrder())
            assert font["name"].getDebugName(1)==m["family"]
            assert font["name"].getDebugName(2)==weight
            assert "Glacial" not in font["name"].getDebugName(6)
            assert "Alfredo Marco Pradil" in font["name"].getDebugName(0)
            assert "SIL Open Font License" in font["name"].getDebugName(13)
            assert font["OS/2"].usWeightClass==m["weight"]
            assert font["head"].yMax<=font["OS/2"].usWinAscent
            assert -font["head"].yMin<=font["OS/2"].usWinDescent
            assert "GSUB" in font and "GPOS" in font
            assert m["file"] in css and "data-design-world='"+m["world"]+"'" in css
            for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789":
                glyph=font.getBestCmap()[ord(c)];ori=original.getBestCmap()[ord(c)]
                width=font["hmtx"].metrics[glyph][0];orig=original["hmtx"].metrics[ori][0]
                assert .90<=width/orig<=1.13,(m,c,width,orig)
                assert font["glyf"][glyph].numberOfContours>0
            sig=digest("".join(outline(font,c) for c in "AgHmoR").encode())
            assert sig!=digest("".join(outline(original,c) for c in "AgHmoR").encode())
            assert sig not in outlines[m["weight"]],m;outlines[m["weight"]].add(sig)
            sha=digest((OUT/m["file"]).read_bytes());assert sha not in binary;binary.add(sha)
            assert font["name"].getDebugName(6) not in names;names.add(font["name"].getDebugName(6))
            if args.specimen:
                from PIL import ImageFont
                file=Path(tmp)/(m["file"]+".ttf");font.flavor=None;font.save(file)
                sample=ImageFont.truetype(str(file),24)
                assert sample.getlength("Read along — 50%")>100
                rows.append((m,ImageFont.truetype(str(file),32),sample,ImageFont.truetype(str(file),16)))
            font.close();original.close()
        if args.specimen:
            from PIL import Image,ImageDraw
            image=Image.new("RGB",(1250,15*112+100),"#0b120e")
            draw=ImageDraw.Draw(image)
            for i in range(15):
                regular=rows[2*i];bold=rows[2*i+1];m,big,sample,small=regular;y=28+i*112
                draw.text((26,y),m["family"]+" · "+m["world"],font=bold[2],fill="#b4f5a9")
                draw.text((26,y+38),"Clear plans. A little progress every day.",font=big,fill="#f3f7ef")
                draw.text((710,y+43),"Let’s listen · Read along · 50%",font=bold[2],fill="#f3f7ef")
                draw.text((26,y+82),"ÁÉÍÓÚ — naïve café · 1234567890",font=small,fill="#c2d7c6")
            image.save(args.specimen)
    print(f"PASS: {len(MAN)} fonts; 408 original mapped characters per face, 30 unique binaries/outlines, names, weights, spacing bounds, clipping bounds, OFL and scoped CSS.")
if __name__=="__main__":main()
