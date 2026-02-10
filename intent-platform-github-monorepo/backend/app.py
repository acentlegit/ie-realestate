
from fastapi import FastAPI, Depends
from security.oidc import get_current_user
from core.tenancy import require_tenant
from core.rate_limit import rate_limit
from security.opa import opa_authorize
from events.producer import publish
import uuid

app = FastAPI(title="Intent Engine")

@app.post("/intent/make_offer")
def make_offer(payload: dict, user=Depends(get_current_user)):
    tenant = require_tenant(user)
    rate_limit(tenant)
    opa_authorize({
        "intent": "MAKE_OFFER",
        "user": user
    })

    event = {
        "event_id": str(uuid.uuid4()),
        "tenant": tenant,
        "intent": "MAKE_OFFER",
        "aggregate_id": payload["property_id"],
        "payload": payload
    }
    publish(event)
    return {"status": "ACCEPTED", "event": event}
