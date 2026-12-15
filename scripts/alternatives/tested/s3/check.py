# One S3 check for every server: python check.py <endpoint> [wait <start_epoch>]
import boto3, botocore, hashlib, os, sys, time, json, urllib.request
from boto3.s3.transfer import TransferConfig
ep = sys.argv[1]
s3 = boto3.client("s3", endpoint_url=ep, aws_access_key_id=os.environ.get("AK","benchkey"), aws_secret_access_key=os.environ.get("SK","benchsecret123"),
                  region_name="us-east-1", config=botocore.config.Config(s3={"addressing_style": "path"}, retries={"max_attempts": 1}, signature_version="s3v4"))
B = "check"
if len(sys.argv) > 2 and sys.argv[2] == "wait":
    start = float(sys.argv[3])
    while True:
        try:
            try: s3.create_bucket(Bucket=B)
            except s3.exceptions.BucketAlreadyOwnedByYou: pass
            s3.put_object(Bucket=B, Key="hello", Body=b"hi"); break
        except Exception: time.sleep(0.25)
    print(json.dumps({"ready_s": round(time.time() - start, 1)})); sys.exit()
res = {}
def step(name, fn):
    t = time.time()
    try: res[name] = {"ok": True, "detail": fn(), "s": round(time.time() - t, 1)}
    except Exception as e: res[name] = {"ok": False, "detail": f"{type(e).__name__}: {e}"[:300]}
    print(name, res[name], flush=True)
def putget():
    body = os.urandom(1 << 20); s3.put_object(Bucket=B, Key="a/one.bin", Body=body)
    assert s3.get_object(Bucket=B, Key="a/one.bin")["Body"].read() == body; return "1 MB round trip matches"
def listing():
    for i in range(25): s3.put_object(Bucket=B, Key=f"l/{i:03}", Body=b"x")
    keys, tok = [], None
    while True:
        kw = {"Bucket": B, "Prefix": "l/", "MaxKeys": 10, **({"ContinuationToken": tok} if tok else {})}
        r = s3.list_objects_v2(**kw); keys += [o["Key"] for o in r.get("Contents", [])]
        if not r.get("IsTruncated"): break
        tok = r["NextContinuationToken"]
    assert len(keys) == 25, len(keys); return "25 keys over 3 pages"
def multipart():
    p = "/work/1g.bin"
    if not os.path.exists(p):
        with open(p, "wb") as f:
            for _ in range(64): f.write(os.urandom(16 << 20))
    h = hashlib.md5(open(p, "rb").read()).hexdigest()
    t = time.time(); s3.upload_file(p, B, "big.bin", Config=TransferConfig(multipart_chunksize=64 << 20, max_concurrency=4)); up = time.time() - t
    t = time.time(); m = hashlib.md5(); body = s3.get_object(Bucket=B, Key="big.bin")["Body"]
    for chunk in iter(lambda: body.read(8 << 20), b""): m.update(chunk)
    down = time.time() - t
    assert m.hexdigest() == h; return f"1 GiB in 16 parts, up {up:.1f}s, down {down:.1f}s, md5 matches"
def presign():
    s3.put_object(Bucket=B, Key="p.txt", Body=b"presigned")
    url = s3.generate_presigned_url("get_object", Params={"Bucket": B, "Key": "p.txt"}, ExpiresIn=300)
    assert urllib.request.urlopen(url).read() == b"presigned"; return "GET by presigned URL works"
def versioning():
    s3.create_bucket(Bucket="vers")
    s3.put_bucket_versioning(Bucket="vers", VersioningConfiguration={"Status": "Enabled"})
    v1 = s3.put_object(Bucket="vers", Key="k", Body=b"one").get("VersionId"); s3.put_object(Bucket="vers", Key="k", Body=b"two")
    n = len(s3.list_object_versions(Bucket="vers", Prefix="k").get("Versions", []))
    old = s3.get_object(Bucket="vers", Key="k", VersionId=v1)["Body"].read()
    assert n == 2 and old == b"one", (n, old); return "2 versions kept, old one readable"
def delete():
    s3.delete_object(Bucket=B, Key="a/one.bin")
    s3.delete_objects(Bucket=B, Delete={"Objects": [{"Key": f"l/{i:03}"} for i in range(25)]})
    left = s3.list_objects_v2(Bucket=B, Prefix="l/").get("KeyCount", 0) + s3.list_objects_v2(Bucket=B, Prefix="a/").get("KeyCount", 0)
    assert left == 0, left; return "single and batch delete"
for n, f in [("putget", putget), ("list", listing), ("multipart", multipart), ("presign", presign), ("versioning", versioning), ("delete", delete)]: step(n, f)
json.dump(res, open(f"/bench/out/check-{sys.argv[2] if len(sys.argv)>2 else 'x'}.json", "w"), indent=1)
