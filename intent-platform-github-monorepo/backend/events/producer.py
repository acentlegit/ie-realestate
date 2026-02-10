
from kafka import KafkaProducer
from kafka.errors import KafkaError
import json, os

_producer = None

def _get_producer():
    global _producer
    if _producer is None:
        try:
            _producer = KafkaProducer(
                bootstrap_servers=os.getenv("KAFKA_BROKER","localhost:9092"),
                enable_idempotence=True,
                value_serializer=lambda v: json.dumps(v).encode(),
                transactional_id="intent-tx"
            )
            _producer.init_transactions()
        except Exception as e:
            # If Kafka is not available at startup, we'll retry on first publish
            print(f"Warning: Could not initialize Kafka producer: {e}")
            _producer = None
    return _producer

def publish(event):
    try:
        producer = _get_producer()
        if producer is None:
            # Retry initialization
            _producer = None
            producer = _get_producer()
            if producer is None:
                raise Exception("Kafka broker not available")
        producer.begin_transaction()
        producer.send("intent-events", event)
        producer.commit_transaction()
    except (KafkaError, Exception) as e:
        # Log error but don't crash - in production you'd want proper logging
        print(f"Kafka error: {e}")
        raise
