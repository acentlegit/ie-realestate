"""Kafka producer — lazy init so app starts without Kafka (engine-only mode)."""
import json
import os

_producer = None


def _get_producer():
    global _producer
    if _producer is None:
        from kafka import KafkaProducer
        _producer = KafkaProducer(
            bootstrap_servers=os.getenv("KAFKA_BROKER", "localhost:9092"),
            enable_idempotence=True,
            value_serializer=lambda v: json.dumps(v).encode(),
            transactional_id="intent-tx",
        )
        _producer.init_transactions()
    return _producer


def publish(event):
    _get_producer().begin_transaction()
    _get_producer().send("intent-events", event)
    _get_producer().commit_transaction()
