import logging
from collections import defaultdict
from typing import Dict

import requests


class NotionCollector:
    """Fetches completed deliverables from a Notion database."""

    BASE_URL = "https://api.notion.com/v1/databases"
    VERSION = "2022-06-28"

    def __init__(self, token: str, database_id: str) -> None:
        self.token = token
        self.database_id = database_id
        self.session = requests.Session()
        self.log = logging.getLogger(self.__class__.__name__)

    def _headers(self) -> Dict[str, str]:
        return {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json",
            "Notion-Version": self.VERSION,
        }

    def collect(self, status_property: str = "Status", owner_property: str = "Owner") -> Dict[str, dict]:
        payload = {
            "filter": {
                "property": status_property,
                "status": {"equals": "Complete"},
            }
        }
        response = self.session.post(
            f"{self.BASE_URL}/{self.database_id}/query",
            headers=self._headers(),
            json=payload,
            timeout=30,
        )
        if response.status_code != 200:
            self.log.error("Failed to query Notion: %s", response.text)
            return {}
        results = response.json().get("results", [])
        contributions = defaultdict(lambda: defaultdict(int))
        for item in results:
            props = item.get("properties", {})
            owner = "unassigned"
            if owner_property in props:
                people = props[owner_property].get("people", [])
                if people:
                    owner = people[0].get("name") or owner
            contributions[owner]["deliverables"] += 1
        scores: Dict[str, dict] = {}
        for owner, metrics in contributions.items():
            score = metrics["deliverables"] * 4
            scores[owner] = {"score": score, "metrics": dict(metrics)}
        return scores


__all__ = ["NotionCollector"]
