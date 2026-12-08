"""Real AST-based patch mutation testing engine to audit generated test suite strength."""

from __future__ import annotations

import ast
import copy
import json
import re
import shutil
import subprocess
import tempfile
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path


@dataclass
class MutantResult:
    """Execution record for a single synthesized AST mutant inside a task's patched hunk."""

    mutant_id: str
    relative_file: str
    lineno: int
    operator: str
    description: str
    status: str  # killed | survived | error
    duration_sec: float

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class TaskMutationReport:
    """Aggregated mutation testing results for a single Harbor task package."""

    task_id: str
    total_mutants: int
    killed: int
    survived: int
    mutation_score: float
    mutants: list[MutantResult] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "task_id": self.task_id,
            "total_mutants": self.total_mutants,
            "killed": self.killed,
            "survived": self.survived,
            "mutation_score": self.mutation_score,
            "mutants": [m.to_dict() for m in self.mutants],
        }


def parse_added_line_ranges(patch_text: str) -> dict[str, set[int]]:
    """Parse unified diff hunks to identify exact 1-based new-file line numbers added/modified."""
    added_by_file: dict[str, set[int]] = {}
    current_file: str | None = None
    new_ln = 0

    for line in patch_text.splitlines():
        if line.startswith("+++ b/"):
            current_file = line[6:].strip()
            added_by_file.setdefault(current_file, set())
        elif line.startswith("@@"):
            m = re.search(r"\+(\d+)(?:,(\d+))?", line)
            if m:
                new_ln = int(m.group(1))
        elif current_file is not None:
            if line.startswith("+") and not line.startswith("+++"):
                added_by_file[current_file].add(new_ln)
                new_ln += 1
            elif line.startswith("-") and not line.startswith("---"):
                continue
            elif line.startswith(" ") or line == "":
                new_ln += 1

    return added_by_file


class _TargetedMutantCollector:
    """Finds clean, syntactically valid AST mutation sites strictly inside patched lines."""

    _CMP_FLIPS = {
        ast.Eq: (ast.NotEq, "Eq -> NotEq"),
        ast.NotEq: (ast.Eq, "NotEq -> Eq"),
        ast.Lt: (ast.GtE, "Lt -> GtE"),
        ast.LtE: (ast.Gt, "LtE -> Gt"),
        ast.Gt: (ast.LtE, "Gt -> LtE"),
        ast.GtE: (ast.Lt, "GtE -> Lt"),
        ast.In: (ast.NotIn, "In -> NotIn"),
        ast.NotIn: (ast.In, "NotIn -> In"),
    }

    @classmethod
    def generate_mutants(
        cls,
        source_code: str,
        rel_file: str,
        target_lines: set[int],
        max_mutants: int = 8,
    ) -> list[tuple[int, str, str, str]]:
        """Return list of (lineno, operator, description, mutated_source)."""
        tree = ast.parse(source_code)
        candidates: list[tuple[int, str, str, ast.AST]] = []

        # Collect indexed paths via parent traversal so each mutant modifies exactly one node
        nodes = list(ast.walk(tree))
        for idx, node in enumerate(nodes):
            ln = getattr(node, "lineno", None)
            if ln is None or ln not in target_lines:
                continue

            if isinstance(node, ast.Compare) and len(node.ops) == 1:
                op_type = type(node.ops[0])
                if op_type in cls._CMP_FLIPS:
                    new_op_cls, desc = cls._CMP_FLIPS[op_type]
                    mut_tree = copy.deepcopy(tree)
                    m_node = list(ast.walk(mut_tree))[idx]
                    m_node.ops[0] = new_op_cls()
                    candidates.append((ln, "CompareOpFlip", desc, mut_tree))

            elif isinstance(node, ast.Constant) and isinstance(node.value, bool):
                mut_tree = copy.deepcopy(tree)
                m_node = list(ast.walk(mut_tree))[idx]
                m_node.value = not node.value
                candidates.append((ln, "BoolConstFlip", f"{node.value} -> {not node.value}", mut_tree))

            elif isinstance(node, ast.BoolOp):
                mut_tree = copy.deepcopy(tree)
                m_node = list(ast.walk(mut_tree))[idx]
                if isinstance(node.op, ast.And):
                    m_node.op = ast.Or()
                    desc = "and -> or"
                else:
                    m_node.op = ast.And()
                    desc = "or -> and"
                candidates.append((ln, "BoolOpFlip", desc, mut_tree))

            elif isinstance(node, ast.Return) and node.value is not None:
                if not (isinstance(node.value, ast.Constant) and node.value.value is None):
                    mut_tree = copy.deepcopy(tree)
                    m_node = list(ast.walk(mut_tree))[idx]
                    m_node.value = ast.Constant(value=None)
                    candidates.append((ln, "ReturnNone", "return expr -> return None", mut_tree))

            elif isinstance(node, ast.If):
                # Negate branch condition (if cond -> if not (cond))
                mut_tree = copy.deepcopy(tree)
                m_node = list(ast.walk(mut_tree))[idx]
                m_node.test = ast.UnaryOp(op=ast.Not(), operand=m_node.test)
                candidates.append((ln, "BranchNegate", "if cond -> if not (cond)", mut_tree))

        # Spread selections across distinct lines and operators for representative coverage
        selected: list[tuple[int, str, str, str]] = []
        seen_lines: set[int] = set()
        # First pass: unique lines, prioritizing diverse operators
        for ln, op, desc, mut_tree in candidates:
            if len(selected) >= max_mutants:
                break
            if ln in seen_lines:
                continue
            try:
                src = ast.unparse(mut_tree) + "\n"
                ast.parse(src)
                selected.append((ln, op, desc, src))
                seen_lines.add(ln)
            except Exception:
                continue

        # Second pass if still under budget
        if len(selected) < max_mutants:
            for ln, op, desc, mut_tree in candidates:
                if len(selected) >= max_mutants:
                    break
                key = (ln, op)
                if any(s[0] == key[0] and s[1] == key[1] for s in selected):
                    continue
                try:
                    src = ast.unparse(mut_tree) + "\n"
                    ast.parse(src)
                    selected.append((ln, op, desc, src))
                except Exception:
                    continue

        return selected


class MutationTester:
    """Executes targeted AST mutation tests against packaged Harbor tasks."""

    def __init__(self, python_exe: str | Path = "python") -> None:
        self.python_exe = str(python_exe)

    def test_task(
        self,
        task_dir: Path,
        baseline_repo: Path,
        max_mutants: int = 8,
    ) -> TaskMutationReport:
        task_id = task_dir.name
        patch_text = (task_dir / "solution" / "solution.patch").read_text(encoding="utf-8")
        feature_test_src = task_dir / "tests" / "test_feature.py"
        added_by_file = parse_added_line_ranges(patch_text)

        with tempfile.TemporaryDirectory(prefix=f"mut_{task_id}_") as tmp:
            work_repo = Path(tmp) / "repo"
            shutil.copytree(
                baseline_repo,
                work_repo,
                ignore=shutil.ignore_patterns(".git", "__pycache__", ".pytest_cache"),
            )
            # Apply solution.patch via git apply inside temporary work copy
            subprocess.run(["git", "init", "-q"], cwd=work_repo, check=True)
            subprocess.run(
                ["git", "apply", str((task_dir / "solution" / "solution.patch").resolve())],
                cwd=work_repo,
                check=True,
                capture_output=True,
                text=True,
            )
            dst_test = work_repo / "tests" / "test_feature.py"
            shutil.copy2(feature_test_src, dst_test)

            # Verify unmutated Oracle passes first
            env_py = str(work_repo / "src")
            base_run = subprocess.run(
                [self.python_exe, "-m", "pytest", str(dst_test), "-q", "--tb=no"],
                cwd=work_repo,
                env={**__import__("os").environ, "PYTHONPATH": env_py},
                capture_output=True,
                text=True,
                timeout=45,
            )
            if base_run.returncode != 0:
                raise RuntimeError(f"Oracle pre-check failed for {task_id}: {base_run.stdout}\n{base_run.stderr}")

            # Collect targeted mutants across patched Python files
            mut_plan: list[tuple[str, int, str, str, str]] = []
            py_files = [f for f in added_by_file if f.endswith(".py") and added_by_file[f]]
            per_file_budget = max(2, max_mutants // max(len(py_files), 1))
            for rel in py_files:
                fpath = work_repo / rel
                if not fpath.is_file():
                    continue
                orig = fpath.read_text(encoding="utf-8")
                muts = _TargetedMutantCollector.generate_mutants(
                    orig, rel, added_by_file[rel], max_mutants=per_file_budget
                )
                for ln, op, desc, mut_src in muts:
                    mut_plan.append((rel, ln, op, desc, mut_src))
            mut_plan = mut_plan[:max_mutants]

            results: list[MutantResult] = []
            for idx, (rel, ln, op, desc, mut_src) in enumerate(mut_plan, start=1):
                fpath = work_repo / rel
                orig = fpath.read_text(encoding="utf-8")
                t0 = time.perf_counter()
                try:
                    fpath.write_text(mut_src, encoding="utf-8")
                    run = subprocess.run(
                        [self.python_exe, "-m", "pytest", str(dst_test), "-q", "--tb=no"],
                        cwd=work_repo,
                        env={**__import__("os").environ, "PYTHONPATH": env_py},
                        capture_output=True,
                        text=True,
                        timeout=25,
                    )
                    status = "killed" if run.returncode != 0 else "survived"
                except subprocess.TimeoutExpired:
                    status = "killed"  # infinite loop introduced by mutant caught by timeout
                finally:
                    fpath.write_text(orig, encoding="utf-8")
                results.append(
                    MutantResult(
                        mutant_id=f"{task_id}_M{idx:02d}",
                        relative_file=rel,
                        lineno=ln,
                        operator=op,
                        description=desc,
                        status=status,
                        duration_sec=round(time.perf_counter() - t0, 3),
                    )
                )

        killed = sum(1 for r in results if r.status == "killed")
        survived = sum(1 for r in results if r.status == "survived")
        total = len(results)
        score = round((killed / total) * 100.0, 1) if total else 0.0
        return TaskMutationReport(
            task_id=task_id,
            total_mutants=total,
            killed=killed,
            survived=survived,
            mutation_score=score,
            mutants=results,
        )

    @staticmethod
    def save_report(reports: list[TaskMutationReport], output_path: Path) -> None:
        total_muts = sum(r.total_mutants for r in reports)
        total_killed = sum(r.killed for r in reports)
        payload = {
            "summary": {
                "tasks_audited": len(reports),
                "total_mutants": total_muts,
                "total_killed": total_killed,
                "total_survived": total_muts - total_killed,
                "overall_mutation_score": round((total_killed / total_muts) * 100.0, 1) if total_muts else 0.0,
            },
            "tasks": {r.task_id: r.to_dict() for r in reports},
        }
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
