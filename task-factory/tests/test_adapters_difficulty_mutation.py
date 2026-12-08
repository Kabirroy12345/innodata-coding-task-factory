"""Unit tests for multi-repo adapters, algorithmic difficulty calibration, and AST mutation testing."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from app.adapters.repo_adapters import (
    CppCMakeAdapter,
    PythonPytestAdapter,
    TypeScriptVitestAdapter,
    detect_adapter,
)
from app.generator.difficulty import DifficultyCalibrator
from app.harbor.mutation_tester import MutationTester, parse_added_line_ranges


def test_multi_repo_adapter_detection_and_rendering(tmp_path: Path) -> None:
    # 1. Python / pytest repo
    py_repo = tmp_path / "py_demo"
    (py_repo / "src" / "demo").mkdir(parents=True)
    (py_repo / "tests").mkdir(parents=True)
    (py_repo / "pyproject.toml").write_text('[project]\nname = "demo"\nversion = "1.0.0"\n', encoding="utf-8")
    (py_repo / "src" / "demo" / "__init__.py").write_text("def greet(name: str) -> str:\n    return name\n", encoding="utf-8")
    (py_repo / "tests" / "test_demo.py").write_text("def test_ok():\n    assert True\n", encoding="utf-8")
    py_adapter = detect_adapter(py_repo)
    assert isinstance(py_adapter, PythonPytestAdapter)
    assert py_adapter.read_metadata(py_repo)["repo_name"] == "demo"
    assert len(py_adapter.analyze_source(py_repo)) == 1
    assert "pytest" in py_adapter.render_test_sh("test_feature.py", ["tests/test_demo.py"])

    # 2. TypeScript / Vitest repo (e.g. colinhacks/zod)
    ts_repo = tmp_path / "zod_demo"
    (ts_repo / "src").mkdir(parents=True)
    (ts_repo / "package.json").write_text(json.dumps({"name": "zod", "version": "3.24.0", "license": "MIT"}), encoding="utf-8")
    (ts_repo / "tsconfig.json").write_text('{"compilerOptions":{"strict":true}}', encoding="utf-8")
    (ts_repo / "src" / "types.ts").write_text("export class ZodType {}\nexport function parseValue(x: string) { return x; }\n", encoding="utf-8")
    (ts_repo / "src" / "types.test.ts").write_text("import { ZodType } from './types';\ntest('works', () => {});\n", encoding="utf-8")
    ts_adapter = detect_adapter(ts_repo)
    assert isinstance(ts_adapter, TypeScriptVitestAdapter)
    assert ts_adapter.read_metadata(ts_repo)["repo_name"] == "zod"
    ts_mods = ts_adapter.analyze_source(ts_repo)
    assert ts_mods[0].classes[0].name == "ZodType"
    assert ts_mods[0].functions[0].name == "parseValue"
    assert len(ts_adapter.analyze_tests(ts_repo)) == 1
    assert "node:22-slim" in ts_adapter.render_dockerfile("https://github.com/colinhacks/zod.git", "abc123")
    assert "vitest run" in ts_adapter.render_test_sh("feature.test.ts", ["src/types.test.ts"])

    # 3. C++ / CMake repo (e.g. open-source-parsers/jsoncpp)
    cpp_repo = tmp_path / "jsoncpp_demo"
    (cpp_repo / "include" / "json").mkdir(parents=True)
    (cpp_repo / "src" / "test_lib_json").mkdir(parents=True)
    (cpp_repo / "CMakeLists.txt").write_text("cmake_minimum_required(VERSION 3.16)\nproject(jsoncpp VERSION 1.9.6)\n", encoding="utf-8")
    (cpp_repo / "include" / "json" / "value.h").write_text("class JSON_API Value {\npublic:\n  bool isNull() const { return true; }\n};\n", encoding="utf-8")
    (cpp_repo / "src" / "test_lib_json" / "main.cpp").write_text('#include "json/value.h"\nJSONTEST_FIXTURE(ValueTest, Basic) {}\n', encoding="utf-8")
    cpp_adapter = detect_adapter(cpp_repo)
    assert isinstance(cpp_adapter, CppCMakeAdapter)
    assert cpp_adapter.read_metadata(cpp_repo)["repo_name"] == "jsoncpp"
    assert cpp_adapter.read_metadata(cpp_repo)["version"] == "1.9.6"
    cpp_mods = cpp_adapter.analyze_source(cpp_repo)
    assert cpp_mods[0].classes[0].name == "Value"
    assert "ctest" in cpp_adapter.render_test_sh("test_feature.cpp", ["ValueTest"])


def test_difficulty_calibrator_ranks_easy_medium_hard() -> None:
    small_patch = (
        "diff --git a/src/click/formatting.py b/src/click/formatting.py\n"
        "--- a/src/click/formatting.py\n"
        "+++ b/src/click/formatting.py\n"
        "@@ -10,2 +10,8 @@\n"
        "+def normalize_heading(text: str) -> str:\n"
        "+    if not text:\n"
        "+        return ''\n"
        "+    return text.strip()\n"
    )
    easy = DifficultyCalibrator.calibrate(
        patch_text=small_patch,
        modified_files=["src/click/formatting.py"],
        test_code="def test_a():\n    assert True\n",
        instruction_md="Harden deterministic formatting output.",
        base_tags=["python", "click"],
    )
    assert easy.difficulty == "easy"
    assert easy.task_type == "hardening"
    assert "formatting" in easy.tags

    large_patch_lines = [
        "diff --git a/src/click/types.py b/src/click/types.py",
        "--- a/src/click/types.py",
        "+++ b/src/click/types.py",
        "@@ -1,2 +1,90 @@",
        "+class CompositeValidator:",
        "+    def validate(self, value):",
    ]
    for i in range(45):
        large_patch_lines.append(f"+        if value == {i}: return value")
    large_patch_lines.extend([
        "diff --git a/src/click/core.py b/src/click/core.py",
        "--- a/src/click/core.py",
        "+++ b/src/click/core.py",
        "@@ -1,2 +1,40 @@",
        "+class ValidationPipeline:",
        "+    def run(self, items):",
        "+        for x in items:",
        "+            if x is None: raise ValueError('bad')",
        "+        return items",
    ])
    hard = DifficultyCalibrator.calibrate(
        patch_text="\n".join(large_patch_lines),
        modified_files=["src/click/types.py", "src/click/core.py"],
        test_code="\n".join(f"def test_{i}():\n    assert {i} == {i}" for i in range(6)),
        instruction_md="Add composite validator chaining across ParamType and Parameter.",
        base_tags=["python", "click"],
    )
    assert hard.difficulty == "hard"
    assert hard.complexity_score > easy.complexity_score
    assert "types" in hard.tags and "core" in hard.tags


def test_mutation_tester_kills_mutants_in_patched_hunk(tmp_path: Path) -> None:
    # Build minimal baseline repo + task package with a real patch and test
    base_repo = tmp_path / "base_repo"
    (base_repo / "src" / "mini").mkdir(parents=True)
    (base_repo / "tests").mkdir(parents=True)
    (base_repo / "src" / "mini" / "__init__.py").write_text("def base() -> int:\n    return 1\n", encoding="utf-8")

    patch_text = (
        "diff --git a/src/mini/__init__.py b/src/mini/__init__.py\n"
        "--- a/src/mini/__init__.py\n"
        "+++ b/src/mini/__init__.py\n"
        "@@ -1,2 +1,7 @@\n"
        " def base() -> int:\n"
        "     return 1\n"
        "+\n"
        "+def is_positive(n: int) -> bool:\n"
        "+    if n > 0:\n"
        "+        return True\n"
        "+    return False\n"
    )
    added = parse_added_line_ranges(patch_text)
    assert added["src/mini/__init__.py"] == {3, 4, 5, 6, 7}

    task_dir = tmp_path / "task_demo"
    (task_dir / "solution").mkdir(parents=True)
    (task_dir / "tests").mkdir(parents=True)
    (task_dir / "solution" / "solution.patch").write_text(patch_text, encoding="utf-8")
    (task_dir / "tests" / "test_feature.py").write_text(
        "from mini import is_positive\n"
        "def test_pos():\n"
        "    assert is_positive(5) is True\n"
        "    assert is_positive(0) is False\n"
        "    assert is_positive(-2) is False\n",
        encoding="utf-8",
    )

    tester = MutationTester(python_exe=sys.executable)
    rep = tester.test_task(task_dir, base_repo, max_mutants=4)
    assert rep.total_mutants >= 2
    assert rep.killed == rep.total_mutants
    assert rep.mutation_score == 100.0
