import datetime as dt
import logging
from collections import defaultdict
from typing import Dict, Optional

import requests


class JiraCollector:
    """Collects completed tasks and story points from Jira Cloud."""

    def __init__(self, domain: str, email: str, api_token: str) -> None:
        self.base_url = f"https://{domain}.atlassian.net/rest/api/3"
        self.auth = (email, api_token)
        self.session = requests.Session()
        self.log = logging.getLogger(self.__class__.__name__)

    def collect(self, project_key: str, since_days: int = 7, jql: Optional[str] = None) -> Dict[str, dict]:
        cutoff = (dt.datetime.utcnow() - dt.timedelta(days=since_days)).strftime("%Y/%m/%d")
        query = jql or f"project={project_key} AND statusCategory=Done AND updated >= {cutoff}"
        start = 0
        max_results = 100
        contributions: Dict[str, Dict[str, float]] = defaultdict(lambda: defaultdict(float))

        while True:
            params = {
                "jql": query,
                "maxResults": max_results,
                "startAt": start,
                "fields": "assignee,customfield_10016,timeoriginalestimate,summary",
            }
            response = self.session.get(
                f"{self.base_url}/search",
                params=params,
                auth=self.auth,
                timeout=30,
            )
            if response.status_code != 200:
                self.log.error("Jira query failed: %s", response.text)
                break
            payload = response.json()
            issues = payload.get("issues", [])
            for issue in issues:
                fields = issue.get("fields", {})
                assignee = (fields.get("assignee") or {}).get("displayName", "unassigned")
                story_points = fields.get("customfield_10016") or 0
                contributions[assignee]["completed_tasks"] += 1
                contributions[assignee]["story_points"] += story_points
            if payload.get("isLast") or len(issues) < max_results:
                break
            start += max_results

        scores: Dict[str, dict] = {}
        for assignee, metrics in contributions.items():
            score = metrics["completed_tasks"] * 2 + metrics["story_points"] * 3
            scores[assignee] = {"score": score, "metrics": dict(metrics)}
        return scores


__all__ = ["JiraCollector"]
