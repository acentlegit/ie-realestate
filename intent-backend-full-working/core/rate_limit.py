
from time import time
from fastapi import HTTPException

BUCKET = {}

def rate_limit(key, limit=100, window=60):
    now = time()
    q = BUCKET.setdefault(key,[])
    q[:] = [t for t in q if now-t < window]
    if len(q)>=limit:
        raise HTTPException(429,"Rate limit exceeded")
    q.append(now)
