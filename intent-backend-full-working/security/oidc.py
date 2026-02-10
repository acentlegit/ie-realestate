"""OIDC / Keycloak — JWKS loaded lazily so app starts without Keycloak (engine-only mode)."""
from fastapi import Header, HTTPException
from jose import jwt
import requests
import os

ISSUER = os.getenv("OIDC_ISSUER", "http://localhost:8080/realms/intent")
AUD = os.getenv("OIDC_AUDIENCE", "intent-api")
_JWKS = None


def _get_jwks():
    global _JWKS
    if _JWKS is None:
        _JWKS = requests.get(f"{ISSUER}/protocol/openid-connect/certs", timeout=5).json()
    return _JWKS


def get_current_user(authorization: str = Header(...)):
    try:
        token = authorization.replace("Bearer ", "")
        return jwt.decode(token, _get_jwks(), audience=AUD, algorithms=["RS256"])
    except Exception as e:
        raise HTTPException(401, str(e))
