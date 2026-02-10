
from sqlalchemy import Column,String,JSON,DateTime
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime

Base = declarative_base()

class Event(Base):
    __tablename__="event_store"
    event_id=Column(String,primary_key=True)
    tenant=Column(String)
    intent=Column(String)
    aggregate_id=Column(String)
    payload=Column(JSON)
    timestamp=Column(DateTime,default=datetime.utcnow)
