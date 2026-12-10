# Ekranın yanlarında boş zolaq: nömrələr ekranı örtmür, xətlə qutuya bağlanır
from PIL import Image, ImageDraw, ImageFont
import os
C=(242,96,12,255); W=(253,253,254,255)
FP='/usr/share/fonts/opentype/inter/Inter-Bold.otf'
if not os.path.exists(FP): FP='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def ann(src,out,marks,s=2,g=None,rad=56):
    im=Image.open(src).convert('RGBA'); g=g or int(84*s/2)
    mk=Image.new('L',im.size,0); ImageDraw.Draw(mk).rounded_rectangle([0,0,im.width-1,im.height-1],radius=rad,fill=255)
    cv=Image.new('RGBA',(im.width+2*g,im.height),(0,0,0,0)); cv.paste(im,(g,0),mk)
    d=ImageDraw.Draw(cv); R=int(34*s/2)+4; F=ImageFont.truetype(FP,int(R*1.25)); lw=max(4,int(7*s/2))
    used={'l':[],'r':[]}
    for m in marks:
        x,y,w,h=[v*s for v in m['r']]; x+=g; pad=int(6*s/2)
        y0=max(4,y-pad); y1=min(cv.height-4,y+h+pad)
        if y1<=y0+10: continue
        d.rounded_rectangle([x-pad,y0,x+w+pad,y1],radius=int(14*s),outline=C,width=lw)
        side=m.get('side','r'); cy=(y0+y1)/2
        cy=max(R+6,min(cv.height-R-6,cy))
        for u in used[side]:
            if abs(u-cy)<2*R+8: cy=u+2*R+10
        used[side].append(cy)
        cx=cv.width-g/2 if side=='r' else g/2
        ex=x+w+pad if side=='r' else x-pad
        ey=min(max(cy,y0+lw),y1-lw)
        d.line([(cx,cy),(ex,ey)],fill=C,width=lw)
        d.ellipse([cx-R,cy-R,cx+R,cy+R],fill=C,outline=W,width=max(3,lw-2))
        t=str(m['n']); bb=d.textbbox((0,0),t,font=F); d.text((cx-(bb[2]-bb[0])/2-bb[0],cy-(bb[3]-bb[1])/2-bb[1]),t,font=F,fill=W)
    cv.save(out)
