
from kafka import KafkaConsumer
from events.models import Event
from db.database import SessionLocal
import json, os

consumer = KafkaConsumer(
    "intent-events",
    bootstrap_servers=os.getenv("KAFKA_BROKER","localhost:9092"),
    enable_auto_commit=False,
    isolation_level="read_committed",
    value_deserializer=lambda m: json.loads(m.decode())
)

def run():
    db = SessionLocal()
    for msg in consumer:
        e = msg.value
        if not db.get(Event,e["event_id"]):
            db.add(Event(**e))
            db.commit()
        consumer.commit()
