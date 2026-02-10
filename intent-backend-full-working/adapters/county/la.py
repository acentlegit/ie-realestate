
import requests
class LACounty:
    def record(self,deed,meta):
        return requests.post("https://la.gov/record",files={"deed":deed},data=meta).json()
