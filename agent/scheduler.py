import datetime as dt
import logging
import time
from typing import Dict, List, Optional

import requests

from collector.github_collector import GitHubCollector
from collector.jira_collector import JiraCollector
from collector.notion_collector import NotionCollector
from payroll_engine.llm_rules import LLMPayrollRulesEngine
from payroll_engine.scoring import ContributionScorer, ScoringConfig


class PayrollScheduler:
    def __init__(
        self,
        github: GitHubCollector,
        jira: JiraCollector,
        notion: NotionCollector,
        scorer: Optional[ContributionScorer] = None,
        rules_engine: Optional[LLMPayrollRulesEngine] = None,
        backend_url: str = "http://localhost:4000",
    ) -> None:
        self.github = github
        self.jira = jira
        self.notion = notion
        self.scorer = scorer or ContributionScorer(ScoringConfig())
        self.rules_engine = rules_engine or LLMPayrollRulesEngine()
        self.backend_url = backend_url.rstrip("/")
        self.log = logging.getLogger(self.__class__.__name__)

    def run_cycle(self, project_key: str, notion_db: str, auto_pay: bool = False) -> Dict[str, int]:
        self.log.info("Starting payroll cycle")
        github_scores = self.github.collect()
        jira_scores = self.jira.collect(project_key)
        notion_scores = self.notion.collect()
        contribution_scores = self.scorer.compute(github_scores, jira_scores, notion_scores)
        self._push_scores(contribution_scores)
        payroll_payload = self._build_rules_payload(contribution_scores)
        self._push_rules(payroll_payload)
        if auto_pay:
            self._trigger_payroll()
        self.log.info("Completed payroll cycle for %s employees", len(contribution_scores))
        return contribution_scores

    def _push_scores(self, scores: Dict[str, int]) -> None:
        payload = {"timestamp": dt.datetime.utcnow().isoformat(), "scores": scores}
        response = requests.post(f"{self.backend_url}/update-score", json=payload, timeout=10)
        response.raise_for_status()

    def _push_rules(self, payroll_payload: List[Dict]) -> None:
        response = requests.post(f"{self.backend_url}/payroll-preview", json={"employees": payroll_payload}, timeout=30)
        if response.status_code >= 400:
            self.log.warning("Failed to push rules preview: %s", response.text)

    def _trigger_payroll(self) -> None:
        response = requests.post(f"{self.backend_url}/pay", json={}, timeout=30)
        if response.status_code >= 400:
            self.log.error("Payroll trigger failed: %s", response.text)

    def _build_rules_payload(self, scores: Dict[str, int]) -> List[Dict]:
        payload = []
        for employee, score in scores.items():
            profile = {
                "employee": employee,
                "base_salary": 0,
                "contribution_score": score,
                "role": "engineer",
                "level": "L2",
            }
            payload.append(self.rules_engine.evaluate_employee(profile))
        return payload

    def start(self, cadence_seconds: int, project_key: str, notion_db: str, auto_pay: bool = False) -> None:
        self.log.info("Scheduler running every %s seconds", cadence_seconds)
        while True:
            try:
                self.run_cycle(project_key, notion_db, auto_pay)
            except Exception as exc:
                self.log.exception("Payroll cycle failed: %s", exc)
            time.sleep(cadence_seconds)


if __name__ == "__main__":  # pragma: no cover
    logging.basicConfig(level=logging.INFO)
    scheduler = PayrollScheduler(
        github=GitHubCollector(token="", repo="org/repo"),
        jira=JiraCollector(domain="your-domain", email="ops@example.com", api_token="token"),
        notion=NotionCollector(token="secret", database_id="db"),
    )
    scheduler.start(cadence_seconds=24 * 60 * 60, project_key="PAY", notion_db="db", auto_pay=False)
