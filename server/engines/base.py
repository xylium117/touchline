"""Base class and contract for all Touchline simulation engines."""

from abc import ABC, abstractmethod
from typing import List
from core.database import CareerDatabase
from core.events import DomainEvent, EventBus


class SimulationEngine(ABC):
    name: str = "base"

    def __init__(self, db: CareerDatabase, event_bus: EventBus):
        self.db = db
        self.event_bus = event_bus

    @abstractmethod
    def validate(self) -> List[str]:
        """Return list of validation errors, or empty list if valid."""
        raise NotImplementedError

    def on_event(self, event: DomainEvent) -> None:
        """Optional hook for reacting to domain events."""
        return None
