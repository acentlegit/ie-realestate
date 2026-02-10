
from fastapi import Header, HTTPException
from jose import jwt
import requests, os

ISSUER = os.getenv("OIDC_ISSUER","http://localhost:8080/realms/intent-platform")
AUD = os.getenv("OIDC_AUDIENCE","intent-api")
JWKS = None

def _get_jwks():
    global JWKS
    if JWKS is None:
        try:
            JWKS = requests.get(f"{ISSUER}/protocol/openid-connect/certs", timeout=2).json()
        except Exception as e:
            # For development, allow bypassing auth if Keycloak is not available
            if os.getenv("SKIP_AUTH", "false").lower() == "true":
                return None
            raise HTTPException(503, f"Auth service unavailable: {str(e)}")
    return JWKS

def get_current_user(authorization: str = Header(None)):
    # Allow skipping auth in development
    if os.getenv("SKIP_AUTH", "false").lower() == "true":
        return {"tenant_id": "dev-tenant", "sub": "dev-user"}
    
    if not authorization:
        raise HTTPException(401, "Missing authorization header")
    
    try:
        token = authorization.replace("Bearer ","")
        jwks = _get_jwks()
        if jwks is None:
            return {"tenant_id": "dev-tenant", "sub": "dev-user"}
        return jwt.decode(token, jwks, audience=AUD, algorithms=["RS256"])
    except Exception as e:
        raise HTTPException(401, str(e))
