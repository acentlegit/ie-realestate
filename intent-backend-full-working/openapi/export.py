
from app import app
import json
json.dump(app.openapi(),open("openapi.json","w"),indent=2)
