# Seed the source bucket: 3,000 files, mixed sizes, fixed seed.
import boto3, botocore, random, sys
from concurrent.futures import ThreadPoolExecutor
s3 = boto3.client("s3", endpoint_url=sys.argv[1], aws_access_key_id="benchkey", aws_secret_access_key="benchsecret123", region_name="us-east-1",
                  config=botocore.config.Config(s3={"addressing_style": "path"}, max_pool_connections=16))
s3.create_bucket(Bucket="src"); rnd = random.Random(42)
sizes = [rnd.randint(1 << 10, 16 << 10) for _ in range(2000)] + [rnd.randint(16 << 10, 1 << 20) for _ in range(900)] + [rnd.randint(1 << 20, 4 << 20) for _ in range(100)]
def put(i): s3.put_object(Bucket="src", Key=f"d{i % 37}/f{i:05}.bin", Body=random.Random(i).randbytes(sizes[i]))
list(ThreadPoolExecutor(16).map(put, range(len(sizes)))); print(len(sizes), "files,", round(sum(sizes) / 2**20), "MiB")
