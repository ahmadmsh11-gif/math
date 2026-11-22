import math, os
from PIL import Image, ImageFilter, ImageChops
bg=Image.open('lab_bg.png').convert('RGBA'); fg=Image.open('lab_fg.png').convert('RGBA')
pose=Image.open('pose_grin.png').convert('RGBA')
H0=1500; sc=H0/pose.height; pose=pose.resize((round(pose.width*sc),H0),Image.LANCZOS); PW=pose.width
# glow sprite
g=Image.new('L',(260,260),0)
for r in range(130,0,-2):
    v=int(255*(1-r/130)**2); Image.Image.paste(g,v,(130-r,130-r,130+r,130+r),Image.new('L',(2*r,2*r),0).point(lambda _:255).resize((2*r,2*r))) if False else None
import numpy as np
yy,xx=np.mgrid[-130:130,-130:130]; gl=np.clip(1-np.sqrt(xx**2+yy**2)/130,0,1)**2.2
glow=Image.fromarray(np.dstack([np.full_like(gl,140),np.full_like(gl,255),np.full_like(gl,215),gl*255]).astype(np.uint8),'RGBA')
tips=[(0.455,0.045),(0.885,0.085)]  # antenna tip positions (fraction of cutout)
cl=lambda x:min(1,max(0,x))
def ease(x): x=cl(x); return 4*x*x*x if x<.5 else 1-(-2*x+2)**3/2
def back(x): x=cl(x); c1=1.9;c3=c1+1; return 1+c3*(x-1)**3+c1*(x-1)**2
seg=lambda t,a,b:cl((t-a)/(b-a))
os.makedirs('cut_out',exist_ok=True)
TOP_HID,TOP_ANT,TOP_EYE,TOP_UP=1660,1340,860,330
for i in range(120):
    t=i/24
    top=TOP_HID+(TOP_ANT-TOP_HID)*ease(seg(t,.25,.9))+(TOP_EYE-TOP_ANT)*ease(seg(t,1.05,1.6))+(TOP_UP-TOP_EYE)*back(seg(t,2.55,3.0))
    gig=1 if 3.0<t<4.85 else 0
    top+=gig*abs(math.sin(t*15))*-14
    glance=math.sin((t-1.6)/0.9*2*math.pi)*28 if 1.6<t<2.5 else 0
    pop=seg(t,2.55,3.0); st=math.sin(pop*math.pi)*0.07 + gig*0.012*math.sin(t*30)
    w=round(PW*(1-st*0.5)); h=round(H0*(1+st))
    m=pose.resize((w,h),Image.BILINEAR)
    ang=(gig*2.2*math.sin(t*7.5)) + glance*0.05
    m=m.rotate(ang,resample=Image.BICUBIC,expand=True,center=(w/2,h))
    frame=bg.copy()
    x=round(540-m.width/2+glance); y=round(top-(h-H0)-(m.height-h))
    frame.alpha_composite(m,(x,y)) if y<1920 else None
    # antenna glow pulse (additive feel via screen blend)
    pulse=0.55+0.25*math.sin(t*6)
    for fx,fy in tips:
        gx=round(540-PW/2+fx*PW+glance-130); gy=round(top+fy*H0-130)
        gg=glow.copy(); a=gg.getchannel('A').point(lambda v:int(v*pulse)); gg.putalpha(a)
        layer=Image.new('RGBA',frame.size,(0,0,0,0)); layer.alpha_composite(gg,(max(gx,-200),max(gy,-200)) if gx>-200 and gy>-200 else (0,0))
        frame=Image.alpha_composite(frame,layer)
    frame.alpha_composite(fg)
    frame.convert('RGB').save(f'cut_out/f{i:04d}.png')
