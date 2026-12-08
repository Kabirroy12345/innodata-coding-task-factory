"""Builds Harbor 0.25.x compliant task packages."""

from __future__ import annotations

import json
from pathlib import Path

from app.adapters.repo_adapters import PythonPytestAdapter, RepoAdapter
from app.generator.difficulty import DifficultyCalibration, DifficultyCalibrator
from app.generator.instruction_generator import InstructionGenerator
from app.generator.solution_generator import GeneratedSolution
from app.generator.task_generator import TaskSpec
from app.generator.test_generator import GeneratedTests


class HarborPackageBuilder:
    """Assembles task_XXX/ directories matching Harbor 0.25.0 schema_version 1.4."""

    def __init__(self, adapter: RepoAdapter | None = None) -> None:
        self.adapter = adapter or PythonPytestAdapter()

    @staticmethod
    def _write_lf(path: Path, content: str) -> None:
        """Write text with LF line endings for Linux container compatibility."""
        path.parent.mkdir(parents=True, exist_ok=True)
        normalized = content.replace("\r\n", "\n")
        with path.open("w", encoding="utf-8", newline="\n") as fh:
            fh.write(normalized)

    @staticmethod
    def render_task_toml(
        spec: TaskSpec,
        repo_url: str,
        base_commit: str,
        license_name: str,
        *,
        calibration: DifficultyCalibration | None = None,
        artifact_paths: list[str] | None = None,
    ) -> str:
        safe_title = spec.title.replace('"', '\\"')
        difficulty = calibration.difficulty if calibration else "medium"
        tags = calibration.tags if calibration and calibration.tags else ["python", "software-engineering"]
        artifacts = artifact_paths or ["/app/src"]
        artifacts_toml = json.dumps(artifacts)
        tags_toml = json.dumps(tags)
        extra_meta = ""
        if calibration:
            extra_meta = (
                f'task_type = "{calibration.task_type}"\n'
                f"complexity_score = {calibration.complexity_score}\n"
            )
        return (
            'schema_version = "1.4"\n'
            f"artifacts = {artifacts_toml}\n\n"
            "[metadata]\n"
            f'task_id = "{spec.task_id}"\n'
            f'title = "{safe_title}"\n'
            f'repository_url = "{repo_url}"\n'
            f'base_commit = "{base_commit}"\n'
            f'license = "{license_name}"\n'
            'category = "software_engineering"\n'
            f'difficulty = "{difficulty}"\n'
            f"{extra_meta}"
            f"tags = {tags_toml}\n\n"
            "[verifier]\n"
            'environment_mode = "separate"\n'
            "timeout_sec = 900.0\n\n"
            "[agent]\n"
            "timeout_sec = 900.0\n\n"
            "[environment]\n"
            "build_timeout_sec = 600.0\n"
        )

    def render_dockerfile(self, repo_url: str, base_commit: str) -> str:
        return self.adapter.render_dockerfile(repo_url, base_commit)

    @staticmethod
    def render_solve_sh() -> str:
        return (
            "#!/bin/bash\n"
            "set -euo pipefail\n\n"
            "cd /app\n"
            "git apply /solution/solution.patch\n"
        )

    def render_test_sh(
        self,
        regression_tests: list[str],
        feature_test_filename: str = "test_feature.py",
    ) -> str:
        return self.adapter.render_test_sh(feature_test_filename, regression_tests)

    def build(
        self,
        *,
        output_root: Path,
        spec: TaskSpec,
        tests: GeneratedTests,
        solution: GeneratedSolution,
        repo_url: str,
        base_commit: str,
        license_name: str,
        repo_name: str = "click",
    ) -> Path:
        """Write a complete Harbor 0.25.0 task directory and return its path."""
        task_dir = output_root / spec.task_id
        task_dir.mkdir(parents=True, exist_ok=True)

        # 1. instruction.md (self-contained, no spoilers)
        instruction_md = InstructionGenerator.render(spec, repo_url, base_commit)
        self._write_lf(task_dir / "instruction.md", instruction_md)

        # 2. Dynamically calibrated task.toml (zero hardcoded difficulty/tags)
        calibration = DifficultyCalibrator.calibrate(
            patch_text=solution.patch_text,
            modified_files=solution.modified_files or spec.target_modules,
            test_code=tests.feature_test_code,
            instruction_md=instruction_md,
            base_tags=self.adapter.base_tags(repo_name),
        )
        self._write_lf(
            task_dir / "task.toml",
            self.render_task_toml(
                spec,
                repo_url,
                base_commit,
                license_name,
                calibration=calibration,
                artifact_paths=list(self.adapter.artifact_paths),
            ),
        )

        # 3. environment/Dockerfile
        self._write_lf(
            task_dir / "environment" / "Dockerfile",
            self.render_dockerfile(repo_url, base_commit),
        )

        # 4. solution/ (Oracle interface)
        self._write_lf(task_dir / "solution" / "solve.sh", self.render_solve_sh())
        self._write_lf(task_dir / "solution" / "solution.patch", solution.patch_text)

        # 5. tests/ (Evaluator interface)
        self._write_lf(
            task_dir / "tests" / "test.sh",
            self.render_test_sh(tests.pass_to_pass, tests.feature_test_filename),
        )
        self._write_lf(task_dir / "tests" / tests.feature_test_filename, tests.feature_test_code)
        self._write_lf(
            task_dir / "tests" / "fail_to_pass.json",
            json.dumps(tests.fail_to_pass, indent=2) + "\n",
        )
        self._write_lf(
            task_dir / "tests" / "pass_to_pass.json",
            json.dumps(tests.pass_to_pass, indent=2) + "\n",
        )

        return task_dir
