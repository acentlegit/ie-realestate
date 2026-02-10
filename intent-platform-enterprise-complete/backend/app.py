
from fastapi import FastAPI, Depends, Header, HTTPException
from jose import jwt
import uuid, requests, os

OIDC_ISSUER = os.getenv("OIDC_ISSUER", "http://localhost:8080/realms/intent")
OIDC_AUDIENCE = os.getenv("OIDC_AUDIENCE", "intent-api")
JWKS_URL = f"{OIDC_ISSUER}/protocol/openid-connect/certs"

jwks = requests.get(JWKS_URL).json()

app = FastAPI(title="Intent Engine")

def get_user(authorization: str = Header(...)):
    try:
        token = authorization.replace("Bearer ", "")
        claims = jwt.decode(token, jwks, audience=OIDC_AUDIENCE, algorithms=["RS256"])
        return claims
    except Exception:
        raise HTTPException(401, "Invalid token")

@app.post("/intent/make_offer")
def make_offer(payload: dict, user=Depends(get_user)):
    return {
        "event_id": str(uuid.uuid4()),
        "tenant": user.get("tenant_id"),
        "status": "ACCEPTED",
        "payload": payload
    }

@app.get("/health")
def health():
    return {"status": "ok"}
