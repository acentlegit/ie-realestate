"""
Session event publishing for real-time updates.
Publishes to session:<sessionId> - all subscribers receive same session data.
Backend only. No polling. No refresh. No mismatch.
Thread-safe: publish() is called from sync code (save_actions, action_outcome, update_stage).
"""
import asyncio
import json
import threading
from queue import Queue
from typing import Dict, List

# session_id -> list of thread-safe Queue for SSE clients (sync publish puts here)
_subscribers: Dict[str, List[Queue]] = {}
_lock = threading.Lock()


async def subscribe(session_id: str) -> Queue:
    """Create a queue for this session. Caller reads from queue until done. Queue is thread-safe."""
    q = Queue()
    with _lock:
        if session_id not in _subscribers:
            _subscribers[session_id] = []
        _subscribers[session_id].append(q)
    return q


async def unsubscribe(session_id: str, q: Queue):
    """Remove subscriber queue."""
    with _lock:
        if session_id in _subscribers:
            try:
                _subscribers[session_id].remove(q)
            except ValueError:
                pass
            if not _subscribers[session_id]:
                del _subscribers[session_id]


def _get_subscribers(session_id: str) -> List[Queue]:
    """Sync: current subscriber queues (for publish from sync code)."""
    with _lock:
        return list(_subscribers.get(session_id, []))


def publish(session_id: str, event_type: str, payload: dict):
    """
    Publish event to all subscribers of session:<sessionId>. Safe to call from sync code.
    Event types: action_created, action_outcome_updated, stage_changed, participant_added
    """
    if not session_id:
        return
    event = {
        "type": event_type,
        "sessionId": session_id,
        "payload": payload,
    }
    msg = f"data: {json.dumps(event)}\n\n"
    for q in _get_subscribers(session_id):
        try:
            q.put(msg)
        except Exception:
            pass
