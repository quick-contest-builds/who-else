# Draws typed answers as photos of handwritten pages, for the test in test/README.md.
# python3 draw.py FONTS_FOLDER mohler.csv OUT_FOLDER   (needs numpy, opencv-python, pillow, fonttools)
import sys,csv,json,random,os,glob,re
import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
from fontTools.ttLib import TTFont
F=sorted(glob.glob(os.path.join(sys.argv[1] if __name__=='__main__' else '/tmp/hw/f','*.ttf')));CM={f:set(TTFont(f).getBestCmap()) for f in F}
XH={}
def font(f,px):  # size a font by its x height, so that every hand is a similar size
    if f not in XH:
        b=ImageFont.truetype(f,200).getbbox('xaen');XH[f]=(b[3]-b[1])/200
    return ImageFont.truetype(f,int(px/XH[f]))
def write(d,xy,text,fo,ink,R,width,gap,f):
    x,y=xy;x0=x;sp=fo.getlength(' ')*R.uniform(.95,1.25)
    for w in text.split():
        w=''.join(c if ord(c) in CM[f] else {'’':"'",'‘':"'",'“':'"','”':'"'}.get(c,'-') for c in w);L=fo.getlength(w)
        if x+L>x0+width and x>x0:x=x0+R.uniform(-6,10);y+=gap
        d.text((x,y+R.uniform(-3,3)),w,font=fo,fill=ink,anchor='ls');x+=L+sp
    return y+gap
def page(blocks,seed,f=None,W=1240,H=1560,hard=1.0,mark=None,xh=None,top=None):
    """blocks: list of (label,text). Returns a photo as an RGB array."""
    R=random.Random(seed);N=np.random.default_rng(seed);f=f or R.choice(F);px=xh or R.uniform(19,25);fo=font(f,px);gap=62
    im=Image.new('RGB',(W,H),(252,251,246));d=ImageDraw.Draw(im)
    for y in range(200,H-20,gap):d.line([(0,y+10),(W,y+10)],fill=(176,200,222),width=2)
    d.line([(150,0),(150,H)],fill=(226,140,140),width=3);ink=R.choice([(28,42,120),(20,30,95),(30,30,40),(40,60,150)])
    y=200 if not top else 262;spot=None
    if top:d.text((175,200),top,font=fo,fill=ink,anchor='ls')
    for lab,t in blocks:
        if lab:d.text((78,y),lab,font=fo,fill=ink,anchor='ls')
        y1=write(d,(175,y),t,fo,ink,R,W-235,gap,f)
        if mark is not None and spot is None:
            spot=1;m=ImageFont.truetype([f for f in F if 'caveat' in f][0],74);d.text((26,y+66),str(mark),font=m,fill=(205,40,35),anchor='ls')
        y=max(y1+gap*R.choice([0,1]),y+gap*(3 if mark is not None and lab=='1.' else 0))
        if y>H-60:break
    a=np.asarray(im).astype(np.float32)
    a+=N.normal(0,2.5*hard,a.shape[:2])[...,None]
    j=34*hard;src=np.float32([[0,0],[W,0],[W,H],[0,H]]);dst=src+np.float32([[R.uniform(-j*.2,j),R.uniform(-j*.2,j)] for _ in range(4)])*np.float32([[1,1],[-1,1],[-1,-1],[1,-1]])
    M=cv2.getPerspectiveTransform(src,dst);a=cv2.warpPerspective(a,M,(W,H),flags=cv2.INTER_LINEAR,borderValue=(120,96,74))
    th=R.uniform(-2.2,2.2)*hard;a=cv2.warpAffine(a,cv2.getRotationMatrix2D((W/2,H/2),th,1),(W,H),borderValue=(120,96,74))
    gx,gy=np.meshgrid(np.linspace(-1,1,W),np.linspace(-1,1,H));q=R.uniform(0,6.28);sh=1-.2*hard*(.5+.5*(gx*np.cos(q)+gy*np.sin(q)))-.08*hard*(gx**2+gy**2);a*=sh[...,None]*np.array([1,.985,.95])
    a=cv2.GaussianBlur(a,(0,0),R.uniform(.5,1.15)*hard+.01);return np.clip(a,0,255).astype(np.uint8),os.path.basename(f)[:-4]
if __name__=='__main__':
    rows=list(csv.DictReader(open(sys.argv[2])));by={}
    for r in rows:by.setdefault(r['id'],[]).append(r['student_answer'])
    P=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','points.json')))['points'];Q=sorted({p['q'] for p in P});other=[a for q in by if q not in Q for a in by[q] if 40<len(a)<160]
    R=random.Random(7);o=sys.argv[3];os.makedirs(o,exist_ok=True);idx=[]
    for q in Q:
        for i,t in enumerate(by[q]):
            s=R.randrange(10**9);im,f=page([('1.',R.choice(other)),('2.',t),('3.',R.choice(other))],s);n=f'{q}_{i}.jpg';cv2.imwrite(f'{o}/{n}',im[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,72]);idx.append([q,i,f,t])
    json.dump(idx,open(o+'/index.json','w'));print(len(idx))
