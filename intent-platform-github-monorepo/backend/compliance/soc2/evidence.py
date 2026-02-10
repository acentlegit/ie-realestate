
import json,subprocess
json.dump({
 "auth":"OIDC",
 "events":"Kafka EOS",
 "infra":"Helm + Terraform",
 "changes":subprocess.getoutput("git log -1")
},open("soc2.json","w"),indent=2)
