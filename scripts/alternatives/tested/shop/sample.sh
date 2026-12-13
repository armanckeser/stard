#!/bin/bash
# sample.sh <seconds>: sum RAM (MiB) and CPU (% of one core) of every container that isn't the shop
end=$((SECONDS+$1)); while [ $SECONDS -lt $end ]; do
docker stats --no-stream --format '{{.Name}} {{.MemUsage}} {{.CPUPerc}}' | grep -v '^shop-' | python3 -c '
import sys,re
m=c=0;n=0
for l in sys.stdin:
  p=l.split();x=re.match(r"([\d.]+)(\w+)",p[1]);m+=float(x[1])*{"B":1/1048576,"KiB":1/1024,"MiB":1,"GiB":1024}[x[2]];c+=float(p[-1].strip("%"));n+=1
print(n,round(m),round(c,1),flush=True)'
sleep 3; done | python3 -c '
import sys,statistics as s
r=[list(map(float,l.split())) for l in sys.stdin]
print("samples",len(r),"containers",int(r[-1][0]),"ram_mib median",s.median(x[1] for x in r),"max",max(x[1] for x in r),"cpu% median",s.median(x[2] for x in r))'
