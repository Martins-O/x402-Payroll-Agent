import datetime as dt
import logging
from collections import defaultdict
from typing import Dict, List, Optional

import requests


class GitHubCollector:
    """Pulls commits, merged PRs, and closed issues from GitHub."""

    BASE_URL = "https://api.github.com"
    WEIGHTS = {
        "commit": 1,
        "merged_pr": 5,
        "issue_closed": 2,
    }

    def __init__(self, token: str, repo: str, owner: Optional[str] = None) -> None:
        self.token = token
        self.repo = repo
        self.owner = owner
        self.session = requests.Session()
        self.log = logging.getLogger(self.__class__.__name__)

    def _headers(self) -> Dict[str, str]:
        headers = {"Accept": "application/vnd.github+json"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        return headers

    def _paginate(self, path: str, params: Optional[Dict[str, str]] = None) -> List[dict]:
        url = f"{self.BASE_URL}/{path}"
        items: List[dict] = []
        page = 1
        while True:
            merged_params = {"per_page": 100, "page": page}
            if params:
                merged_params.update(params)
            response = self.session.get(url, headers=self._headers(), params=merged_params, timeout=30)
            if response.status_code == 404:
                self.log.warning("GitHub repo not found: %s", url)
                break
            response.raise_for_status()
            batch = response.json()
            if not batch:
                break
            items.extend(batch)
            if len(batch) < 100:
                break
            page += 1
        return items

    def _repo_path(self) -> str:
        if "/" in self.repo:
            return f"repos/{self.repo}"
        if not self.owner:
            raise ValueError("Owner is required when repo is not in owner/repo format")
        return f"repos/{self.owner}/{self.repo}"

    def collect(self, since: Optional[dt.datetime] = None) -> Dict[str, dict]:
        since = since or (dt.datetime.utcnow() - dt.timedelta(days=7))
        iso_since = since.isoformat() + "Z"
        path = self._repo_path()
        contributions: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))

        commits = self._paginate(f"{path}/commits", params={"since": iso_since})
        for commit in commits:
            login = (commit.get("author") or {}).get("login") or (commit.get("commit") or {}).get("author", {}).get("email", "unknown")
            contributions[login]["commits"] += 1

        pulls = self._paginate(f"{path}/pulls", params={"state": "closed", "sort": "updated", "direction": "desc"})
        for pr in pulls:
            if pr.get("merged_at") and pr["merged_at"] >= iso_since:
                login = (pr.get("user") or {}).get("login", "unknown")
                contributions[login]["merged_pr"] += 1

        issues = self._paginate(f"{path}/issues", params={"state": "closed", "since": iso_since})
        for issue in issues:
            if issue.get("pull_request"):
                continue
            login = (issue.get("closed_by") or {}).get("login")
            if not login:
                continue
            contributions[login]["issues_closed"] += 1

        scored: Dict[str, dict] = {}
        for login, metrics in contributions.items():
            score = (
                metrics.get("commits", 0) * self.WEIGHTS["commit"]
                + metrics.get("merged_pr", 0) * self.WEIGHTS["merged_pr"]
                + metrics.get("issues_closed", 0) * self.WEIGHTS["issue_closed"]
            )
            scored[login] = {"score": score, "metrics": dict(metrics)}
        return scored


__all__ = ["GitHubCollector"]
