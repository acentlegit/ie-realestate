
import requests, os
OPA_URL = os.getenv("OPA_URL","http://localhost:8181/v1/data/intent/allow")

def opa_authorize(input_doc):
    r = requests.post(OPA_URL,json={"input":input_doc})
    if not r.json().get("result"):
        raise Exception("OPA denied")
