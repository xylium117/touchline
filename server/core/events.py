"""Event-driven communication bus between independent simulation engines."""

from collections import defaultdict
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Callable, Dict, List, Optional
from pydantic import BaseModel, Field
import uuid


class EventType(str, Enum):
    CAREER_CREATED = "career.created"
    DAY_ADVANCED = "calendar.day_advanced"
    WEEK_ADVANCED = "calendar.week_advanced"
    MONTH_ADVANCED = "calendar.month_advanced"
    SEASON_ENDED = "calendar.season_ended"
    SEASON_STARTED = "calendar.season_started"
    MATCH_COMPLETED = "match.completed"
    PLAYER_INJURED = "player.injured"
    PLAYER_RECOVERED = "player.recovered"
    PLAYER_DEVELOPED = "player.developed"
    PLAYER_RETIRED = "player.retired"
    YOUTH_INTAKE = "youth.intake"
    TRANSFER_OFFER_MADE = "transfer.offer_made"
    TRANSFER_COMPLETED = "transfer.completed"
    CONTRACT_SIGNED = "contract.signed"
    CONTRACT_EXPIRED = "contract.expired"
    FACILITY_UPGRADE_STARTED = "facility.upgrade_started"
    FACILITY_UPGRADE_COMPLETED = "facility.upgrade_completed"
    FINANCE_TRANSACTION = "finance.transaction"
    MANAGER_HIRED = "manager.hired"
    MANAGER_DISMISSED = "manager.dismissed"
    ACHIEVEMENT_UNLOCKED = "achievement.unlocked"
    RECORD_BROKEN = "record.broken"


class DomainEvent(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: EventType
    career_id: str
    sim_date: str
    payload: Dict[str, Any] = Field(default_factory=dict)
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


EventHandler = Callable[[DomainEvent], None]


class EventBus:
    """Synchronous in-process event bus with optional event history recording."""

    def __init__(self, max_history: int = 500):
        self._subscribers: Dict[EventType, List[EventHandler]] = defaultdict(list)
        self._wildcard_subscribers: List[EventHandler] = []
        self._history: List[DomainEvent] = []
        self._max_history = max_history

    def subscribe(self, event_type: Optional[EventType], handler: EventHandler) -> None:
        if event_type is None:
            if handler not in self._wildcard_subscribers:
                self._wildcard_subscribers.append(handler)
        else:
            if handler not in self._subscribers[event_type]:
                self._subscribers[event_type].append(handler)

    def publish(self, event: DomainEvent) -> None:
        self._history.append(event)
        if len(self._history) > self._max_history:
            self._history = self._history[-self._max_history:]

        for handler in self._subscribers.get(event.type, []):
            handler(event)
        for handler in self._wildcard_subscribers:
            handler(event)

    def recent_events(self, limit: int = 50) -> List[DomainEvent]:
        return list(self._history[-limit:])
