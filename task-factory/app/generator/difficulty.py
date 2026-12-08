"""Algorithmic difficulty, task-type, and domain-tag calibration from real patch and test metrics."""

from __future__ import annotations

import ast
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path


@dataclass
class DifficultyCalibration:
    """Transparent, data-driven difficulty and taxonomy calibration for a generated task."""

    difficulty: str  # easy | medium | hard
    complexity_score: float
    task_type: str  # feature | hardening | bugfix | refactor
    tags: list[str] = field(default_factory=list)
    metrics: dict[str, int | float] = field(default_factory=dict)

    def to_dict(self) -> dict:
        return asdict(self)


class DifficultyCalibrator:
    """Computes task difficulty, task_type, and tags strictly from patch diff, AST, and tests."""

    _BRANCH_NODES = (
        ast.If,
        ast.For,
        ast.AsyncFor,
        ast.While,
        ast.Try,
        ast.ExceptHandler,
        ast.With,
        ast.AsyncWith,
        ast.BoolOp,
        ast.IfExp,
    )

    @classmethod
    def calibrate(
        cls,
        *,
        patch_text: str,
        modified_files: list[str],
        test_code: str,
        instruction_md: str = "",
        base_tags: list[str] | None = None,
    ) -> DifficultyCalibration:
        added_lines = 0
        deleted_lines = 0
        hunks = 0
        added_code_lines: list[str] = []

        for line in patch_text.splitlines():
            if line.startswith("@@"):
                hunks += 1
            elif line.startswith("+") and not line.startswith("+++"):
                added_lines += 1
                added_code_lines.append(line[1:])
            elif line.startswith("-") and not line.startswith("---"):
                deleted_lines += 1

        # Analyze structural complexity of added code (AST when valid, regex fallback for hunk fragments)
        new_classes, new_funcs, ast_branches = cls._analyze_added_code("\n".join(added_code_lines))
        f2p_tests, assertions = cls._analyze_test_code(test_code)
        files_touched = max(len(set(modified_files)), 1)

        score = round(
            added_lines * 0.25
            + deleted_lines * 0.35
            + (files_touched - 1) * 14.0
            + hunks * 2.5
            + new_classes * 7.5
            + new_funcs * 2.5
            + ast_branches * 1.4
            + f2p_tests * 1.2,
            2,
        )

        if score < 38.0:
            difficulty = "easy"
        elif score < 72.0:
            difficulty = "medium"
        else:
            difficulty = "hard"

        task_type = cls._infer_task_type(
            deleted_lines=deleted_lines,
            added_lines=added_lines,
            instruction_md=instruction_md,
        )
        tags = cls._derive_tags(
            base_tags=base_tags or ["python"],
            modified_files=modified_files,
            task_type=task_type,
        )

        return DifficultyCalibration(
            difficulty=difficulty,
            complexity_score=score,
            task_type=task_type,
            tags=tags,
            metrics={
                "added_lines": added_lines,
                "deleted_lines": deleted_lines,
                "hunks": hunks,
                "files_touched": files_touched,
                "new_classes": new_classes,
                "new_functions": new_funcs,
                "ast_branches": ast_branches,
                "feature_tests": f2p_tests,
                "assertions": assertions,
            },
        )

    @classmethod
    def _analyze_added_code(cls, snippet: str) -> tuple[int, int, int]:
        # Dedent common leading whitespace so method-level hunks can parse cleanly
        lines = [l for l in snippet.splitlines() if l.strip()]
        if not lines:
            return (0, 0, 0)
        min_indent = min(len(l) - len(l.lstrip(" ")) for l in lines)
        dedented = "\n".join(l[min_indent:] if len(l) >= min_indent else l for l in lines)
        try:
            tree = ast.parse(dedented)
            new_classes = sum(1 for n in ast.walk(tree) if isinstance(n, ast.ClassDef))
            new_funcs = sum(1 for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)))
            branches = sum(1 for n in ast.walk(tree) if isinstance(n, cls._BRANCH_NODES))
            return (new_classes, new_funcs, branches)
        except SyntaxError:
            # Fragment hunks (e.g., mid-function insertions) fall back to lexical Python counts
            new_classes = len(re.findall(r"^\s*class\s+[A-Za-z_]\w*", snippet, re.MULTILINE))
            new_funcs = len(re.findall(r"^\s*(?:async\s+)?def\s+[A-Za-z_]\w*", snippet, re.MULTILINE))
            branches = len(
                re.findall(r"\b(?:if|elif|for|while|try|except|with|and|or)\b", snippet)
            )
            return (new_classes, new_funcs, branches)

    @staticmethod
    def _analyze_test_code(test_code: str) -> tuple[int, int]:
        if not test_code.strip():
            return (0, 0)
        try:
            tree = ast.parse(test_code)
            f2p = sum(
                1
                for n in ast.walk(tree)
                if isinstance(n, ast.FunctionDef) and n.name.startswith("test_")
            )
            asserts = sum(1 for n in ast.walk(tree) if isinstance(n, ast.Assert))
            raises = len(re.findall(r"pytest\.raises\s*\(", test_code))
            return (f2p, asserts + raises)
        except SyntaxError:
            return (len(re.findall(r"def\s+test_", test_code)), test_code.count("assert "))

    @staticmethod
    def _infer_task_type(*, deleted_lines: int, added_lines: int, instruction_md: str) -> str:
        # Inspect only title + Feature Objective section so boilerplate "without regressions" never skews classification
        head = instruction_md.split("## Requirements")[0].lower()
        if any(k in head for k in ("fix bug", "bugfix", "crash", "incorrectly", "broken behavior")):
            return "bugfix"
        if any(k in head for k in ("harden", "deterministic", "prune", "cleanup", "teardown", "validator", "diagnostic", "guardrail", "strict")):
            return "hardening"
        if deleted_lines > 0 and deleted_lines >= max(8, int(added_lines * 0.35)):
            return "refactor"
        return "feature"

    @staticmethod
    def _derive_tags(
        *,
        base_tags: list[str],
        modified_files: list[str],
        task_type: str,
    ) -> list[str]:
        tags: list[str] = list(dict.fromkeys(t.lower() for t in base_tags if t))
        if task_type not in tags:
            tags.append(task_type)
        for rel in modified_files:
            stem = Path(rel).stem.lstrip("_").replace("_impl", "").replace("_", "-")
            if stem and stem not in ("init", "main") and stem not in tags:
                tags.append(stem)
        return tags[:6]
