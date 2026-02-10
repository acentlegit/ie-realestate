
import requests
class RESOAdapter:
    def __init__(self,base,token):
        self.base=base
        self.h={"Authorization":f"Bearer {token}"}
    def search(self,q):
        return requests.get(f"{self.base}/Property",headers=self.h,params=q).json()
