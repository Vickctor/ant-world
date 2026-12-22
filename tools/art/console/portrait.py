import scene,cv2,numpy as np
from scene import *
import os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','src','ui','assets','console')+os.sep
def por(name,yaw,mm,out,bg=(96,116,60),pitch=24,oy=0):
    scene.rng=np.random.default_rng(3);s=Scene(mm,pitch);n1=noise(1,1)
    def col(x,y):
        c=np.array(bg)*(1.25-abs(y-430)/330) ; return c*(1+scene.rng.uniform(-.08,.08))
    s.img=mosaic(col,20);s.m(name,720,455+oy,yaw=yaw)
    im=s.flush(.5);w,h=int(190*K),int(346*K);x,y=int(720*K-w/2),int(430*K-h/2)
    im=im[y:y+h,x:x+w];cv2.imwrite(out,im,[1,90]);return cv2.resize(im,(190,346))
soil=(120,86,56)
a=[por('ant_worker_LOD0',.75,38,OUT+'portrait_ant.jpg'),por('prey_spider_LOD0',.6,24,OUT+'portrait_spider.jpg',(140,70,48)),por('ant_queen_LOD0',.8,19.5,OUT+'portrait_queen.jpg',soil),por('prey_caterpillar_LOD0',.9,17.5,OUT+'portrait_cat.jpg')]
cv2.imwrite('c.jpg',np.hstack(a))
