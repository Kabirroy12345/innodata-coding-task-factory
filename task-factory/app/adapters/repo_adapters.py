"""Multi-language repository adapters supporting Python (click), TypeScript (zod), and C++ (jsoncpp)."""

from __future__ import annotations

import json
import re
import tomllib
from abc import ABC, abstractmethod
from dataclasses import asdict, dataclass
from pathlib import Path

from app.analyzer.code_analyzer import ClassSummary, CodeAnalyzer, FunctionSummary, ModuleSummary
from app.analyzer.test_analyzer import TestAnalyzer, TestFileSummary


@dataclass(frozen=True)
class AdapterCapabilities:
    """Structured metadata describing an adapter's language and container runtime."""

    name: str
    language: str
    test_framework: str
    base_image: str
    artifact_paths: list[str]
    example_repos: list[str]

    def to_dict(self) -> dict:
        return asdict(self)


class RepoAdapter(ABC):
    """Abstract adapter isolating language-specific parsing, Dockerfiles, and verifiers."""

    name: str
    language: str
    test_framework: str
    base_image: str
    artifact_paths: tuple[str, ...]
    example_repos: tuple[str, ...]

    def capabilities(self) -> AdapterCapabilities:
        return AdapterCapabilities(
            name=self.name,
            language=self.language,
            test_framework=self.test_framework,
            base_image=self.base_image,
            artifact_paths=list(self.artifact_paths),
            example_repos=list(self.example_repos),
        )

    @abstractmethod
    def matches(self, repo_path: Path) -> bool:
        """Return True if this adapter can analyze and package `repo_path`."""

    @abstractmethod
    def read_metadata(self, repo_path: Path) -> dict[str, str]:
        """Extract repo_name, version, license_name, and runtime_spec dynamically."""

    @abstractmethod
    def analyze_source(self, repo_path: Path) -> list[ModuleSummary]:
        """Extract structured module/class/function inventory from source files."""

    @abstractmethod
    def analyze_tests(self, repo_path: Path) -> list[TestFileSummary]:
        """Extract structured test-file inventory from the repository test suite."""

    @abstractmethod
    def render_dockerfile(self, repo_url: str, base_commit: str) -> str:
        """Render a reproducible Harbor container Dockerfile for this language stack."""

    @abstractmethod
    def render_test_sh(
        self,
        feature_test_filename: str,
        regression_tests: list[str],
    ) -> str:
        """Render a Harbor v0.25.0 separate-verifier script with artifact sync."""

    def base_tags(self, repo_name: str) -> list[str]:
        tags = [self.language.lower()]
        clean = re.sub(r"[^a-z0-9_-]+", "-", repo_name.lower()).strip("-")
        if clean and clean not in tags:
            tags.append(clean)
        return tags


class PythonPytestAdapter(RepoAdapter):
    """Adapter for Python repositories using pyproject.toml / setup.py and pytest."""

    name = "python-pytest"
    language = "python"
    test_framework = "pytest"
    base_image = "python:3.12-slim"
    artifact_paths = ("/app/src",)
    example_repos = ("pallets/click",)

    def __init__(self) -> None:
        self._code = CodeAnalyzer()
        self._tests = TestAnalyzer()

    def matches(self, repo_path: Path) -> bool:
        return (
            (repo_path / "pyproject.toml").is_file()
            or (repo_path / "setup.py").is_file()
            or (repo_path / "setup.cfg").is_file()
        )

    def read_metadata(self, repo_path: Path) -> dict[str, str]:
        meta = {
            "repo_name": repo_path.name,
            "version": "unknown",
            "license_name": "BSD-3-Clause",
            "runtime_spec": ">=3.10",
        }
        pp = repo_path / "pyproject.toml"
        if pp.is_file():
            project = tomllib.loads(pp.read_text(encoding="utf-8")).get("project", {})
            meta["repo_name"] = str(project.get("name", meta["repo_name"]))
            meta["version"] = str(project.get("version", meta["version"]))
            lic = project.get("license")
            if isinstance(lic, str):
                meta["license_name"] = lic
            elif isinstance(lic, dict) and lic.get("text"):
                meta["license_name"] = str(lic["text"])
            meta["runtime_spec"] = str(project.get("requires-python", meta["runtime_spec"]))
        return meta

    def _source_root(self, repo_path: Path) -> Path:
        src_dir = repo_path / "src"
        if src_dir.is_dir():
            pkg_dirs = [p for p in sorted(src_dir.iterdir()) if p.is_dir() and (p / "__init__.py").is_file()]
            if len(pkg_dirs) == 1:
                return pkg_dirs[0]
            return src_dir
        return repo_path

    def analyze_source(self, repo_path: Path) -> list[ModuleSummary]:
        return self._code.analyze_directory(self._source_root(repo_path), repo_root=repo_path)

    def analyze_tests(self, repo_path: Path) -> list[TestFileSummary]:
        tests_dir = repo_path / "tests"
        if not tests_dir.is_dir():
            tests_dir = repo_path / "test"
        return self._tests.analyze_directory(tests_dir, repo_path)

    def render_dockerfile(self, repo_url: str, base_commit: str) -> str:
        return (
            f"FROM {self.base_image}\n\n"
            "RUN apt-get update && apt-get install -y --no-install-recommends git \\\n"
            "    && rm -rf /var/lib/apt/lists/*\n\n"
            "WORKDIR /app\n"
            f"RUN git clone {repo_url} /app && \\\n"
            f"    git checkout --detach {base_commit}\n\n"
            "RUN pip install --no-cache-dir -e . pytest==9.2.0\n"
        )

    def render_test_sh(
        self,
        feature_test_filename: str,
        regression_tests: list[str],
    ) -> str:
        reg_args = " ".join(regression_tests)
        pytest_targets = f"/app/tests/{feature_test_filename} {reg_args}".strip()
        return (
            "#!/bin/bash\n"
            "set -u\n\n"
            "cd /app\n"
            "mkdir -p /logs/verifier\n"
            "if [ -d /logs/artifacts/app/src ]; then\n"
            "  rm -rf /app/src\n"
            "  cp -a /logs/artifacts/app/src /app/src\n"
            "fi\n"
            f"cp /tests/{feature_test_filename} /app/tests/{feature_test_filename}\n\n"
            f"if pytest {pytest_targets} -rA; then\n"
            "  echo 1 > /logs/verifier/reward.txt\n"
            "else\n"
            "  echo 0 > /logs/verifier/reward.txt\n"
            "fi\n"
        )


class TypeScriptVitestAdapter(RepoAdapter):
    """Adapter for TypeScript repositories using package.json + tsconfig.json (e.g., colinhacks/zod)."""

    name = "typescript-vitest"
    language = "typescript"
    test_framework = "vitest"
    base_image = "node:22-slim"
    artifact_paths = ("/app/src", "/app/packages")
    example_repos = ("colinhacks/zod",)

    _CLASS_RE = re.compile(r"^\s*(?:export\s+)?(?:abstract\s+)?class\s+([A-Za-z_]\w*)", re.MULTILINE)
    _FUNC_RE = re.compile(r"^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_]\w*)\s*\(([^)]*)\)", re.MULTILINE)
    _EXPORT_RE = re.compile(r"^\s*export\s+(?:const|type|interface|enum)\s+([A-Za-z_]\w*)", re.MULTILINE)
    _TEST_RE = re.compile(r"\b(?:test|it)\s*\(", re.MULTILINE)

    def matches(self, repo_path: Path) -> bool:
        return (repo_path / "package.json").is_file() and (
            (repo_path / "tsconfig.json").is_file()
            or any(repo_path.glob("tsconfig*.json"))
        )

    def read_metadata(self, repo_path: Path) -> dict[str, str]:
        meta = {
            "repo_name": repo_path.name,
            "version": "unknown",
            "license_name": "MIT",
            "runtime_spec": "node>=20",
        }
        pkg = repo_path / "package.json"
        if pkg.is_file():
            data = json.loads(pkg.read_text(encoding="utf-8"))
            meta["repo_name"] = str(data.get("name", meta["repo_name"]))
            meta["version"] = str(data.get("version", meta["version"]))
            meta["license_name"] = str(data.get("license", meta["license_name"]))
            engines = data.get("engines", {})
            if isinstance(engines, dict) and engines.get("node"):
                meta["runtime_spec"] = f"node {engines['node']}"
        return meta

    def _collect_ts_files(self, repo_path: Path) -> list[Path]:
        files: list[Path] = []
        for root_name in ("src", "packages"):
            base = repo_path / root_name
            if base.is_dir():
                for p in sorted(base.rglob("*.ts")):
                    if "node_modules" in p.parts or p.name.endswith(".d.ts"):
                        continue
                    files.append(p)
        return files

    def analyze_source(self, repo_path: Path) -> list[ModuleSummary]:
        summaries: list[ModuleSummary] = []
        for path in self._collect_ts_files(repo_path):
            if ".test." in path.name or ".spec." in path.name or "__tests__" in path.parts:
                continue
            text = path.read_text(encoding="utf-8", errors="replace")
            rel = path.relative_to(repo_path).as_posix()
            classes = [
                ClassSummary(name=m.group(1), bases=[], docstring="", lineno=text[: m.start()].count("\n") + 1)
                for m in self._CLASS_RE.finditer(text)
            ]
            funcs = [
                FunctionSummary(
                    name=m.group(1),
                    args=[a.strip().split(":")[0].strip() for a in m.group(2).split(",") if a.strip()],
                    docstring="",
                    lineno=text[: m.start()].count("\n") + 1,
                    is_public=not m.group(1).startswith("_"),
                )
                for m in self._FUNC_RE.finditer(text)
            ]
            exports = [m.group(1) for m in self._EXPORT_RE.finditer(text)]
            summaries.append(
                ModuleSummary(
                    relative_path=rel,
                    module_name=path.stem,
                    line_count=len(text.splitlines()),
                    docstring="",
                    exports=exports,
                    classes=classes,
                    functions=funcs,
                )
            )
        return summaries

    def analyze_tests(self, repo_path: Path) -> list[TestFileSummary]:
        summaries: list[TestFileSummary] = []
        for path in self._collect_ts_files(repo_path):
            if not (".test." in path.name or ".spec." in path.name or "__tests__" in path.parts):
                continue
            text = path.read_text(encoding="utf-8", errors="replace")
            rel = path.relative_to(repo_path).as_posix()
            imports = re.findall(r'from\s+["\']([^"\']+)["\']', text)
            summaries.append(
                TestFileSummary(
                    relative_path=rel,
                    test_count=len(self._TEST_RE.findall(text)),
                    imported_modules=sorted(set(imports))[:15],
                )
            )
        return summaries

    def render_dockerfile(self, repo_url: str, base_commit: str) -> str:
        return (
            f"FROM {self.base_image}\n\n"
            "RUN apt-get update && apt-get install -y --no-install-recommends git \\\n"
            "    && rm -rf /var/lib/apt/lists/* && corepack enable\n\n"
            "WORKDIR /app\n"
            f"RUN git clone {repo_url} /app && \\\n"
            f"    git checkout --detach {base_commit}\n\n"
            "RUN if [ -f pnpm-lock.yaml ]; then pnpm install --frozen-lockfile; else npm ci; fi\n"
        )

    def render_test_sh(
        self,
        feature_test_filename: str,
        regression_tests: list[str],
    ) -> str:
        reg_args = " ".join(regression_tests)
        targets = f"src/__tests__/{feature_test_filename} {reg_args}".strip()
        return (
            "#!/bin/bash\n"
            "set -u\n\n"
            "cd /app\n"
            "mkdir -p /logs/verifier src/__tests__\n"
            "for p in src packages; do\n"
            "  if [ -d \"/logs/artifacts/app/$p\" ]; then\n"
            "    rm -rf \"/app/$p\"\n"
            "    cp -a \"/logs/artifacts/app/$p\" \"/app/$p\"\n"
            "  fi\n"
            "done\n"
            f"cp /tests/{feature_test_filename} /app/src/__tests__/{feature_test_filename}\n\n"
            f"if npx vitest run {targets}; then\n"
            "  echo 1 > /logs/verifier/reward.txt\n"
            "else\n"
            "  echo 0 > /logs/verifier/reward.txt\n"
            "fi\n"
        )


class CppCMakeAdapter(RepoAdapter):
    """Adapter for C++ CMake repositories (e.g., open-source-parsers/jsoncpp)."""

    name = "cpp-cmake"
    language = "cpp"
    test_framework = "ctest"
    base_image = "gcc:13"
    artifact_paths = ("/app/include", "/app/src")
    example_repos = ("open-source-parsers/jsoncpp",)

    _CLASS_RE = re.compile(r"^\s*(?:class|struct)\s+(?:JSON_API\s+)?([A-Za-z_]\w*)\s*(?::|\{)", re.MULTILINE)
    _FUNC_RE = re.compile(
        r"^\s*(?:virtual\s+|static\s+|inline\s+)?[A-Za-z_][\w:<>&*\s]+?\s+([A-Za-z_]\w*)\s*\(([^;{}]*)\)\s*(?:const)?\s*\{",
        re.MULTILINE,
    )
    _TEST_RE = re.compile(r"\b(?:JSONTEST_FIXTURE|TEST_F|TEST)\s*\(", re.MULTILINE)

    def matches(self, repo_path: Path) -> bool:
        return (repo_path / "CMakeLists.txt").is_file()

    def read_metadata(self, repo_path: Path) -> dict[str, str]:
        meta = {
            "repo_name": repo_path.name,
            "version": "unknown",
            "license_name": "MIT",
            "runtime_spec": "C++17 / CMake",
        }
        cm = repo_path / "CMakeLists.txt"
        if cm.is_file():
            txt = cm.read_text(encoding="utf-8", errors="replace")
            m = re.search(r"project\s*\(\s*([A-Za-z0-9_-]+)(?:[^)]*VERSION\s+([0-9.]+))?", txt, re.IGNORECASE)
            if m:
                meta["repo_name"] = m.group(1)
                if m.group(2):
                    meta["version"] = m.group(2)
        return meta

    def analyze_source(self, repo_path: Path) -> list[ModuleSummary]:
        summaries: list[ModuleSummary] = []
        for root_name in ("include", "src"):
            base = repo_path / root_name
            if not base.is_dir():
                continue
            for ext in ("*.h", "*.hpp", "*.cpp", "*.cc"):
                for path in sorted(base.rglob(ext)):
                    if "test" in path.parts or "test_" in path.name:
                        continue
                    text = path.read_text(encoding="utf-8", errors="replace")
                    rel = path.relative_to(repo_path).as_posix()
                    classes = [
                        ClassSummary(name=m.group(1), bases=[], docstring="", lineno=text[: m.start()].count("\n") + 1)
                        for m in self._CLASS_RE.finditer(text)
                    ]
                    funcs = [
                        FunctionSummary(
                            name=m.group(1),
                            args=[a.strip() for a in m.group(2).split(",") if a.strip()][:6],
                            docstring="",
                            lineno=text[: m.start()].count("\n") + 1,
                            is_public=not m.group(1).startswith("_"),
                        )
                        for m in self._FUNC_RE.finditer(text)
                        if m.group(1) not in ("if", "for", "while", "switch", "catch")
                    ]
                    summaries.append(
                        ModuleSummary(
                            relative_path=rel,
                            module_name=path.stem,
                            line_count=len(text.splitlines()),
                            docstring="",
                            exports=[],
                            classes=classes,
                            functions=funcs,
                        )
                    )
        return summaries

    def analyze_tests(self, repo_path: Path) -> list[TestFileSummary]:
        summaries: list[TestFileSummary] = []
        for root_name in ("src/test_lib_json", "tests", "test"):
            base = repo_path / root_name
            if not base.is_dir():
                continue
            for path in sorted(base.rglob("*.cpp")):
                text = path.read_text(encoding="utf-8", errors="replace")
                rel = path.relative_to(repo_path).as_posix()
                inc = re.findall(r'#include\s+[<"]([^>"]+)[>"]', text)
                summaries.append(
                    TestFileSummary(
                        relative_path=rel,
                        test_count=max(1, len(self._TEST_RE.findall(text))),
                        imported_modules=sorted(set(inc))[:15],
                    )
                )
        return summaries

    def render_dockerfile(self, repo_url: str, base_commit: str) -> str:
        return (
            f"FROM {self.base_image}\n\n"
            "RUN apt-get update && apt-get install -y --no-install-recommends git cmake ninja-build \\\n"
            "    && rm -rf /var/lib/apt/lists/*\n\n"
            "WORKDIR /app\n"
            f"RUN git clone {repo_url} /app && \\\n"
            f"    git checkout --detach {base_commit}\n\n"
            "RUN cmake -B build -G Ninja -DBUILD_TESTING=ON && cmake --build build\n"
        )

    def render_test_sh(
        self,
        feature_test_filename: str,
        regression_tests: list[str],
    ) -> str:
        reg_filter = "|".join(regression_tests) if regression_tests else ".*"
        return (
            "#!/bin/bash\n"
            "set -u\n\n"
            "cd /app\n"
            "mkdir -p /logs/verifier\n"
            "for p in include src; do\n"
            "  if [ -d \"/logs/artifacts/app/$p\" ]; then\n"
            "    rm -rf \"/app/$p\"\n"
            "    cp -a \"/logs/artifacts/app/$p\" \"/app/$p\"\n"
            "  fi\n"
            "done\n"
            f"cp /tests/{feature_test_filename} /app/src/test_lib_json/{feature_test_filename}\n\n"
            f"if cmake --build build && ctest --test-dir build --output-on-failure -R \"{reg_filter}\"; then\n"
            "  echo 1 > /logs/verifier/reward.txt\n"
            "else\n"
            "  echo 0 > /logs/verifier/reward.txt\n"
            "fi\n"
        )


_ADAPTERS: tuple[RepoAdapter, ...] = (
    PythonPytestAdapter(),
    TypeScriptVitestAdapter(),
    CppCMakeAdapter(),
)


def list_adapters() -> list[RepoAdapter]:
    """Return all registered repository adapters."""
    return list(_ADAPTERS)


def detect_adapter(repo_path: Path) -> RepoAdapter:
    """Auto-detect the appropriate language/test adapter for `repo_path`."""
    resolved = repo_path.resolve()
    for adapter in _ADAPTERS:
        if adapter.matches(resolved):
            return adapter
    return PythonPytestAdapter()
