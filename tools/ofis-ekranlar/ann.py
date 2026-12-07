from PIL import Image, ImageDraw, ImageFont
import json, sys
C=(242,96,12); W=(253,253,254)
F=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Bold.otf' if __import__('os').path.exists('/usr/share/fonts/opentype/inter/Inter-Bold.otf') else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 44)
def ann(src, out, marks, crop=None, s=2):
    im=Image.open(src).convert('RGB'); d=ImageDraw.Draw(im)
    for m in marks:
        x,y,w,h=[v*s for v in m['r']]; pad=8
        d.rounded_rectangle([x-pad,y-pad,x+w+pad,y+h+pad], radius=28, outline=C, width=7)
        side=m.get('side','r'); R=34
        cy=y+h/2 if 'dy' not in m else y+h/2+m['dy']*s
        if side=='r': cx=min(im.width-R-6, x+w+pad+R+36 if x+w+pad+2*R+40<im.width else x+w-R-12)
        else: cx=max(R+6, x-pad-R-36 if x-pad-2*R-40>0 else x+R+12)
        if 'bx' in m: cx=m['bx']*s
        if 'by' in m: cy=m['by']*s
        ex=x+w+pad if cx>x+w else (x-pad if cx<x else cx)
        if abs(cx-ex)>R+4: d.line([(cx-(R if cx>ex else -R),cy),(ex,cy if 'by' not in m else y+h/2)],fill=C,width=7)
        d.ellipse([cx-R,cy-R,cx+R,cy+R], fill=C, outline=W, width=5)
        t=str(m['n']); bb=d.textbbox((0,0),t,font=F); d.text((cx-(bb[2]-bb[0])/2-bb[0], cy-(bb[3]-bb[1])/2-bb[1]), t, font=F, fill=W)
    if crop: im=im.crop([v*s for v in crop])
    # yuvarlaq künclər
    mk=Image.new('L',im.size,0); ImageDraw.Draw(mk).rounded_rectangle([0,0,im.width-1,im.height-1],radius=56,fill=255)
    o=Image.new('RGBA',im.size,(0,0,0,0)); o.paste(im,(0,0),mk)
    o.save(out, optimize=True)
