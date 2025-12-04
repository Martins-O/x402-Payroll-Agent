from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from typing import Dict, List, Optional

try:
    from openai import OpenAI  # type: ignore
except ImportError:  # pragma: no cover - optional dependency
    OpenAI = None  # type: ignore


@dataclass
class RulesEngineConfig:
    model: str = "gpt-4o-mini"
    temperature: float = 0.1
    role_adjustments: Dict[str, float] = field(
        default_factory=lambda: {"engineer": 1.0, "designer": 0.95, "product": 1.05, "ops": 0.9}
    )
    salary_bands: Dict[str, Dict[str, int]] = field(
        default_factory=lambda: {
            "L1": {"min": 65000, "max": 90000},
            "L2": {"min": 90000, "max": 130000},
            "L3": {"min": 130000, "max": 170000},
            "exec": {"min": 170000, "max": 250000},
        }
    )
    penalty_rules: Dict[str, float] = field(
        default_factory=lambda: {
            "late_reporting": 0.03,
            "policy_violation": 0.05,
            "cap_table_hold": 0.02,
        }
    )
    bonus_tiers: Dict[str, float] = field(
        default_factory=lambda: {
            "baseline": 0.02,
            "strong": 0.08,
            "elite": 0.15,
        }
    )


class LLMPayrollRulesEngine:
    def __init__(self, api_key: Optional[str] = None, config: Optional[RulesEngineConfig] = None) -> None:
        self.config = config or RulesEngineConfig()
        self.client = OpenAI(api_key=api_key) if OpenAI and api_key else None
        self.log = logging.getLogger(self.__class__.__name__)

    def evaluate_batch(self, profiles: List[Dict]) -> List[Dict]:
        return [self.evaluate_employee(profile) for profile in profiles]

    def evaluate_employee(self, profile: Dict) -> Dict:
        if self.client:
            try:
                prompt = self._build_prompt(profile)
                response = self.client.responses.create(
                    model=self.config.model,
                    temperature=self.config.temperature,
                    input=prompt,
                )
                text = response.output[0].content[0].text  # type: ignore[attr-defined]
                parsed = json.loads(text)
                return parsed
            except Exception as exc:  # pragma: no cover - network path
                self.log.warning("LLM call failed, using fallback: %s", exc)
        return self._fallback_rules(profile)

    def _build_prompt(self, profile: Dict) -> str:
        instructions = {
            "bands": self.config.salary_bands,
            "bonuses": self.config.bonus_tiers,
            "penalties": self.config.penalty_rules,
            "role_adjustments": self.config.role_adjustments,
            "profile": profile,
            "response_format": {
                "final_salary": "number",
                "penalty_rate": "number",
                "bonus_rate": "number",
                "reasoning": "string",
            },
        }
        return json.dumps(instructions)

    def _fallback_rules(self, profile: Dict) -> Dict:
        base_salary = float(profile.get("base_salary", 0))
        level = str(profile.get("level", "L1"))
        role = str(profile.get("role", "engineer")).lower()
        cs = float(profile.get("contribution_score", 0))
        adjustments = profile.get("policy_flags", {})

        band = self.config.salary_bands.get(level, {"min": base_salary * 0.8, "max": base_salary * 1.3})
        base = max(base_salary, band["min"])
        base = min(base, band["max"])

        if cs >= 8500:
            bonus_rate = self.config.bonus_tiers["elite"]
        elif cs >= 6500:
            bonus_rate = self.config.bonus_tiers["strong"]
        else:
            bonus_rate = self.config.bonus_tiers["baseline"]

        penalty_rate = 0.0
        for flag, impact in self.config.penalty_rules.items():
            if adjustments and adjustments.get(flag):
                penalty_rate += impact
        if cs < 4000:
            penalty_rate += 0.05

        role_multiplier = self.config.role_adjustments.get(role, 1.0)
        final_salary = base * role_multiplier
        final_salary *= 1 + bonus_rate - penalty_rate
        final_salary += float(profile.get("custom_adjustment", 0))

        return {
            "employee": profile.get("employee"),
            "final_salary": round(final_salary, 2),
            "bonus_rate": round(bonus_rate, 4),
            "penalty_rate": round(penalty_rate, 4),
            "reasoning": f"Applied band {level}, role multiplier {role_multiplier}, bonus {bonus_rate}, penalties {penalty_rate}.",
        }


__all__ = ["LLMPayrollRulesEngine", "RulesEngineConfig"]
