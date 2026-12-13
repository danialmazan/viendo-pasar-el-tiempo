"""Estimate translation of 1957 source imagery against 1978 at 1.25 metres per pixel."""
import numpy as np
from PIL import Image

def spectrum(year, x, y):
    with Image.open(f'site/img/{year}_{x}_{y}.webp') as im:
        return np.fft.fft2(np.asarray(im.convert('L'),dtype=float))

for x,y in [(0,0),(-2000,-2000),(-2000,0),(0,2000),(2000,0),(0,4000)]:
    product=spectrum(1957,x,y)*spectrum(1978,x,y).conj()
    corr=np.fft.ifft2(product/(abs(product)+1)**.72).real
    row,col=np.unravel_index(corr.argmax(),corr.shape)
    east=1.25*((col+800)%1600-800)
    north=-1.25*((row+800)%1600-800)
    print(f'{x:5d} {y:5d}   source {east:6.2f} E {north:6.2f} N   residual {east-109:5.2f} E {north-207:5.2f} N')
