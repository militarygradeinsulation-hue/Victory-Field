import struct,sys,glob,os
def read(p):
    d=open(p,'rb').read()
    if d[:5]==b'solid' and b'facet' in d[:300]:
        tris=[];cur=[]
        for line in d.decode().splitlines():
            t=line.split()
            if t and t[0]=='vertex':
                cur.append(tuple(float(x) for x in t[1:4]))
                if len(cur)==3: tris.append(tuple(cur));cur=[]
        return tris
    n=struct.unpack('<I',d[80:84])[0];tris=[]
    for i in range(n):
        o=84+i*50;v=struct.unpack('<12f',d[o:o+48])
        tris.append((v[3:6],v[6:9],v[9:12]))
    return tris
