import numpy as np
from PIL import Image, ImageFilter
src=Image.open('/root/.claude/uploads/a28eb412-fb22-5709-8e8b-3d7dc460cbcb/c276dfe3-image.jpg').convert('RGB')
a=np.asarray(src).astype(np.float32)
H,W,_=a.shape
# background model: per-row colour from clean columns (between characters / edges), linear in x
cols=[5,40,1880,1920,2740]
bgL=a[:,[5,40],:].mean(1); bgM=a[:,[1880,1920],:].mean(1); bgR=a[:,[2700,2740],:].mean(1)
def bg_at(x0,x1):
    xs=np.arange(x0,x1)[None,:,None]
    # interpolate between middle-column sample and edges
    left=np.where(xs<1900, bgL[:,None,:]+(bgM-bgL)[:,None,:]*(xs-20)/(1900-20), bgM[:,None,:]+(bgR-bgM)[:,None,:]*(xs-1900)/(2720-1900))
    return left
for name,(x0,x1) in {'pose_grin':(900,1880),'pose_cross':(60,940),'pose_point':(1880,2752)}.items():
    crop=a[:,x0:x1]; bg=bg_at(x0,x1)
    d=np.sqrt(((crop-bg)**2).sum(2))
    # chroma difference matters more (character is saturated)
    sat=crop.max(2)-crop.min(2); bsat=bg.max(2)-bg.min(2)
    score=np.maximum(d/1.0, (sat-bsat)*2.2)
    alpha=np.clip((score-14)/22,0,1)
    m=Image.fromarray((alpha*255).astype(np.uint8))
    m=m.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    # keep only largest connected blob region-ish: drop the floor shadow by cutting below feet line handled later
    rgba=Image.fromarray(crop.astype(np.uint8)).convert('RGBA'); rgba.putalpha(m)
    bb=rgba.getbbox(); rgba=rgba.crop(bb); rgba.save(name+'.png'); print(name,bb,rgba.size)
