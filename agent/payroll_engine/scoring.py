from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Dict, Iterable, Mapping


@dataclass
class ScoringConfig:
    github_weight: float = 0.4
    jira_weight: float = 0.35
    notion_weight: float = 0.25
    min_score: int = 0
    max_score: int = 10000


@dataclass
class ContributionScorer:
    config: ScoringConfig = field(default_factory=ScoringConfig)

    def _merge_sources(self, sources: Iterable[Mapping[str, dict]]) -> Dict[str, Dict[str, float]]:
        merged: Dict[str, Dict[str, float]] = {}
        for source in sources:
            for person, payload in source.items():
                merged.setdefault(person, {"github": 0.0, "jira": 0.0, "notion": 0.0})
                merged[person].update(payload)
        return merged

    def _weighted_scores(self, merged: Dict[str, Dict[str, float]]) -> Dict[str, float]:
        weighted: Dict[str, float] = {}
        for person, payload in merged.items():
            github_score = payload.get("github", payload.get("score", 0))
            jira_score = payload.get("jira", payload.get("score", 0))
            notion_score = payload.get("notion", payload.get("score", 0))
            weighted[person] = (
                github_score * self.config.github_weight
                + jira_score * self.config.jira_weight
                + notion_score * self.config.notion_weight
            )
        return weighted

    def _normalize(self, weighted: Mapping[str, float]) -> Dict[str, int]:
        if not weighted:
            return {}
        raw_values = list(weighted.values())
        min_val = min(raw_values)
        max_val = max(raw_values)
        span = max(max_val - min_val, 1e-9)
        normalized: Dict[str, int] = {}
        for person, value in weighted.items():
            ratio = (value - min_val) / span
            scaled = math.floor(self.config.min_score + ratio * (self.config.max_score - self.config.min_score))
            normalized[person] = int(scaled)
        return normalized

    def compute(self, github: Mapping[str, dict], jira: Mapping[str, dict], notion: Mapping[str, dict]) -> Dict[str, int]:
        merged = self._merge_sources([self._tag_scores(github, "github"), self._tag_scores(jira, "jira"), self._tag_scores(notion, "notion")])
        weighted = self._weighted_scores(merged)
        return self._normalize(weighted)

    @staticmethod
    def _tag_scores(source: Mapping[str, dict], label: str) -> Dict[str, Dict[str, float]]:
        tagged: Dict[str, Dict[str, float]] = {}
        for person, payload in source.items():
            tagged[person] = {label: float(payload.get("score", 0))}
        return tagged


__all__ = ["ContributionScorer", "ScoringConfig"]
