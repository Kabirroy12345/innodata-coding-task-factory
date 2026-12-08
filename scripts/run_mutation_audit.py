"""Runs real AST patch mutation testing across all packaged Harbor tasks and writes reports/mutation_validation_report.json."""

from __future__ import annotations

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
FACTORY_ROOT = REPO_ROOT / "task-factory"
TASKS_DIR = REPO_ROOT / "tasks"
REPORT_PATH = REPO_ROOT / "reports" / "mutation_validation_report.json"

sys.path.insert(0, str(FACTORY_ROOT))

from app.config import FactoryConfig
from app.harbor.mutation_tester import MutationTester


def main() -> None:
    cfg = FactoryConfig.from_env(factory_root=FACTORY_ROOT)
    baseline = cfg.repository_path
    if not (baseline / ".git").exists():
        raise RuntimeError(f"Baseline Click repository not found at {baseline}")

    tester = MutationTester(python_exe=sys.executable)
    task_dirs = sorted(p for p in TASKS_DIR.iterdir() if p.is_dir() and p.name.startswith("task_"))
    reports = []

    print(f"=== AST MUTATION AUDIT ({len(task_dirs)} tasks, baseline={baseline.name}) ===", flush=True)
    for tdir in task_dirs:
        rep = tester.test_task(tdir, baseline, max_mutants=8)
        reports.append(rep)
        print(
            f"[{rep.task_id}] killed={rep.killed}/{rep.total_mutants} "
            f"({rep.mutation_score:.1f}%) | survived={rep.survived}",
            flush=True,
        )

    tester.save_report(reports, REPORT_PATH)
    total_m = sum(r.total_mutants for r in reports)
    total_k = sum(r.killed for r in reports)
    pct = (total_k / total_m * 100.0) if total_m else 0.0
    print(f"\nOVERALL MUTATION SCORE: {total_k}/{total_m} ({pct:.1f}%) -> saved to {REPORT_PATH}", flush=True)


if __name__ == "__main__":
    main()
