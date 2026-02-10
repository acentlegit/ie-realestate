
def require_tenant(user):
    t = user.get("tenant_id")
    if not t:
        raise Exception("Missing tenant")
    return t
