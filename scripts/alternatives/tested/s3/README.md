# S3 server test for /alternatives/repo/minio/minio/

Everything runs as containers under the compose project `s3bench`, one server at a time.

```sh
openssl rand -hex 32   # paste into garage.toml as rpc_secret; don't commit that
docker compose --profile source up -d source
docker compose build client
docker run -d --name s3bench-cl --network s3bench_default -v "$PWD:/bench" -v s3bench_work:/work s3bench-client sleep infinity
docker exec s3bench-cl python /bench/seed.py http://source:9000
./run.sh rustfs        # also: seaweedfs garage silo versitygw; results land in out/<tool>/
docker rm -f s3bench-cl && docker compose --profile '*' down -v
```

The keys in these files are throwaway test keys for a local network.
