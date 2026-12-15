#!/bin/bash
# run.sh <tool>: time to first write, S3 check, migration, RAM. Leaves the tool running for a screenshot.
set -u; T=$1; C=s3bench-$T-1; O=out/$T; mkdir -p $O
PORT=9000; [ $T = garage ] && PORT=3900
AK=benchkey; SK=benchsecret123
mem() { docker stats --no-stream --format '{{.MemUsage}}' $C | awk '{print $1}'; }
t0=$(date +%s.%N)
docker compose --profile $T up -d $T >/dev/null 2>&1
if [ $T = garage ]; then
  G="docker exec $C /garage"
  until ID=$($G status 2>/dev/null | awk '/NO ROLE|pending/{print $1; exit}'); [ -n "$ID" ]; do sleep 0.25; done
  $G layout assign -z dc1 -c 10G $ID >/dev/null && $G layout apply --version 1 >/dev/null
  K=$($G key create bench 2>/dev/null); AK=$(echo "$K" | awk '/Key ID/{print $NF}'); SK=$(echo "$K" | awk '/Secret key/{print $NF}')
  $G bucket create check >/dev/null; $G bucket allow --read --write --owner check --key bench >/dev/null
  $G bucket create vers >/dev/null; $G bucket allow --read --write --owner vers --key bench >/dev/null
  $G bucket create migrated >/dev/null; $G bucket allow --read --write --owner migrated --key bench >/dev/null
fi
docker exec -e AK=$AK -e SK=$SK s3bench-cl python /bench/check.py http://$T:$PORT wait 0 >/dev/null
t1=$(date +%s.%N); echo "ready_s $(awk "BEGIN{print $t1-$t0}")" | tee $O/ready.txt
sleep 60; for i in $(seq 10); do mem; sleep 3; done > $O/idle.txt
( while :; do mem; sleep 2; done ) > $O/load.txt & S=$!
docker exec -e AK=$AK -e SK=$SK s3bench-cl python /bench/check.py http://$T:$PORT $T
R="-e RCLONE_CONFIG_SRC_TYPE=s3 -e RCLONE_CONFIG_SRC_PROVIDER=Other -e RCLONE_CONFIG_SRC_ENDPOINT=http://source:9000 -e RCLONE_CONFIG_SRC_ACCESS_KEY_ID=benchkey -e RCLONE_CONFIG_SRC_SECRET_ACCESS_KEY=benchsecret123
 -e RCLONE_CONFIG_DST_TYPE=s3 -e RCLONE_CONFIG_DST_PROVIDER=Other -e RCLONE_CONFIG_DST_ENDPOINT=http://$T:$PORT -e RCLONE_CONFIG_DST_ACCESS_KEY_ID=$AK -e RCLONE_CONFIG_DST_SECRET_ACCESS_KEY=$SK"
m0=$(date +%s.%N)
docker run --rm --network s3bench_default $R rclone/rclone:latest sync src:src dst:migrated --transfers 16 --checkers 16 -q 2>&1 | tail -5 > $O/sync.txt
m1=$(date +%s.%N); echo "sync_s $(awk "BEGIN{print $m1-$m0}")" | tee $O/migrate.txt
docker run --rm --network s3bench_default $R rclone/rclone:latest check src:src dst:migrated --one-way 2>&1 | tail -3 | tee -a $O/migrate.txt
docker run --rm --network s3bench_default $R rclone/rclone:latest size dst:migrated 2>&1 | tee -a $O/migrate.txt
sleep 4; kill $S
echo "$AK $SK" > $O/keys.txt
