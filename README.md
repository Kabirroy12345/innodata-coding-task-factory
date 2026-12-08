<div align="center">

<a href="https://kabirroy12345.github.io/innodata-coding-task-factory/">
  <img src="assets/readme-banner.svg" alt="Automated AI Coding Task Factory — Innodata AI Hackathon 2026" width="100%" />
</a>

<br/>

[![Live Workbench](https://img.shields.io/badge/LIVE_WORKBENCH-LAUNCH_INTERACTIVE_DEMO-0B1936?style=for-the-badge&logo=githubpages&logoColor=F5DF9A)](https://kabirroy12345.github.io/innodata-coding-task-factory/)
[![Solution Deck](https://img.shields.io/badge/SOLUTION_DECK-11--SLIDE_PDF-8B6B1E?style=for-the-badge&logo=adobeacrobatreader&logoColor=white)](Innodata_Coding_Task_Factory_Solution_Deck.pdf)
[![Harbor Framework](https://img.shields.io/badge/HARBOR-v0.25.0_·_SCHEMA_1.4-1E3A5F?style=for-the-badge&logo=docker&logoColor=white)](tasks/)

[![Harbor Lint](https://img.shields.io/badge/harbor_lint-8%2F8_PASS-15803D?style=flat-square)](reports/final_harbor_validation_report.md)
[![Docker NOP](https://img.shields.io/badge/Docker_NOP-8%2F8_Reward_0.0-B45309?style=flat-square)](validation_runs/)
[![Docker Oracle](https://img.shields.io/badge/Docker_Oracle-8%2F8_Reward_1.0-15803D?style=flat-square)](validation_runs/)
[![AST Mutation](https://img.shields.io/badge/AST_Mutants_Killed-44%2F52_(84.6%25)-1D4ED8?style=flat-square)](reports/mutation_validation_report.json)
[![Factory Pytest](https://img.shields.io/badge/Factory_Tests-9%2F9_PASS-15803D?style=flat-square)](task-factory/tests/)
[![Live HTTPS QA](https://img.shields.io/badge/Live_Browser_QA-57%2F57_PASS-0F766E?style=flat-square)](https://kabirroy12345.github.io/innodata-coding-task-factory/)
[![License](https://img.shields.io/badge/Target_License-BSD--3--Clause-475569?style=flat-square)](https://github.com/pallets/click/commit/cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)

<br/>

**An automated, adapter-driven Python benchmark factory that ingests an untouched upstream repository ([`pallets/click`](https://github.com/pallets/click/commit/cf19179e8e2fd54c601378cec9e0d21bb12b6fb1) `v8.5.1` @ `cf19179`), discovers genuinely novel software engineering tasks via AST analysis, algorithmically calibrates `Easy / Medium / Hard` difficulty, audits test rigor with real AST patch mutation testing, and emits Docker-verified Harbor `v0.25.0` evaluation packages.**

[Live Interactive Workbench](https://kabirroy12345.github.io/innodata-coding-task-factory/) &nbsp;&middot;&nbsp;
[Verified 8-Task Matrix](#verified-harbor-v0250-benchmark-matrix) &nbsp;&middot;&nbsp;
[Architecture](#system-architecture) &nbsp;&middot;&nbsp;
[Three Engineering Pillars](#three-engineering-pillars) &nbsp;&middot;&nbsp;
[Audit Log](#engineering-audit-log-real-bugs-caught--fixed) &nbsp;&middot;&nbsp;
[Judge Quickstart](#evaluator-quickstart--reproduction)

</div>

---

## Executive Telemetry Scorecard

Every metric below is extracted programmatically by [`scripts/build_workbench_data.py`](scripts/build_workbench_data.py) from real Harbor `v0.25.0` Docker trial artifacts, executed AST patch mutation runs, and automated headless browser QA — **zero hardcoded counters, zero fabricated logs**.

| Verification Gate | Verified Result | Concrete Evidence |
|---|---:|---|
| **Harbor Schema Lint (`v0.25.0`)** | **`8 / 8 PASS`** (`0` warnings) | [`tasks/task_001` .. `task_008`](tasks/) (`schema_version = "1.4"`) |
| **Docker NOP Baseline (`-a nop`)** | **`8 / 8` → Reward `0.0`** (`0` exceptions) | `40` F2P failures + `0` regressions on untouched `cf19179` |
| **Docker Oracle Reference (`-a oracle`)** | **`8 / 8` → Reward `1.0`** (`0` exceptions) | `41` F2P tests + `2,559` regression tests = **`2,600` passed** |
| **Deterministic Artifact Integrity** | **`8 / 8` Exact SHA-256 Match** | Identical `task_checksum` across NOP & Oracle (`21` archived trials) |
| **Real AST Patch Mutation Audit** | **`44 / 52` Killed (`84.6%`)** | [`reports/mutation_validation_report.json`](reports/mutation_validation_report.json) |
| **Difficulty & Domain Diversity** | **`8` Click Modules · `3` Tiers** | `2 Easy · 2 Medium · 4 Hard` &nbsp;|&nbsp; `5 Feature · 3 Hardening` |
| **Factory Unit & Integration Suite** | **`9 / 9 PASS`** (`9.94s`) | [`task-factory/tests/`](task-factory/tests/) (adapters, calibrator, mutation, lint, dry-run) |
| **Live GitHub Pages Browser QA** | **`57 / 57 PASS`** (`0` errors) | Verified live over HTTPS on desktop (`1440px`) & mobile (`390px`) |

---

## Verified Harbor v0.25.0 Benchmark Matrix

Executed sequentially in real containers (**Docker Engine `29.1.3`**, **Docker Compose `2.40.3`**, **WSL2 Ubuntu `24.04.3 LTS`**, **Python `3.12.3`**, **Harbor `0.25.0`**, **Pytest `9.2.0`**) against untouched **Pallets Click `8.5.1`** (`cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`).

| Task | Feature Title | Calibration | Target Modules | Lint | NOP | Oracle | Oracle Verifier (`F2P + Reg`) | AST Mutants | Package |
|---|---|---|---|:---:|:---:|:---:|---|---:|:---:|
| [`task_001`](tasks/task_001) | **CliRunner Virtual Filesystem & Environment Sandbox** | `hard` (`197.8`) · `feature` | `testing.py` | PASS | `0.0` | `1.0` | `5 F2P + 744 reg` | **`8/8` (100%)** | [`.zip`](docs/downloads/task_001.zip) |
| [`task_002`](tasks/task_002) | **Interactive Prompt Auto-Correction Filter** | `medium` (`64.6`) · `feature` | `_termui_impl.py`, `termui.py` | PASS | `0.0` | `1.0` | `5 F2P + 265 reg` | `5/8` (62.5%) | [`.zip`](docs/downloads/task_002.zip) |
| [`task_003`](tasks/task_003) | **Interactive Prompt Retries with Custom Predicates** | `easy` (`23.2`) · `feature` | `termui.py` | PASS | `0.0` | `1.0` | `5 F2P + 265 reg` | **`3/3` (100%)** | [`.zip`](docs/downloads/task_003.zip) |
| [`task_004`](tasks/task_004) | **Stream Lifecycle Event Hooks & Auto-Cleanup** | `hard` (`135.8`) · `hardening` | `utils.py`, `core.py` | PASS | `0.0` | `1.0` | `6 F2P + 24 reg` | `2/6` (33.3%) | [`.zip`](docs/downloads/task_004.zip) |
| [`task_005`](tasks/task_005) | **Progress Bar ETA Smoothing & Custom Format Tokens** | `hard` (`74.1`) · `feature` | `_termui_impl.py`, `termui.py` | PASS | `0.0` | `1.0` | `6 F2P + 265 reg` | `3/4` (75.0%) | [`.zip`](docs/downloads/task_005.zip) |
| [`task_006`](tasks/task_006) | **HelpFormatter Deterministic Row Sorting & Empty-Section Pruning** | `easy` (`37.3`) · `hardening` | `formatting.py` | PASS | `0.0` | `1.0` | `4 F2P + 37 reg` | **`8/8` (100%)** | [`.zip`](docs/downloads/task_006.zip) |
| [`task_007`](tasks/task_007) | **ShellCompletion Candidate Deduplication, Priority & Bounding** | `medium` (`50.4`) · `feature` | `shell_completion.py` | PASS | `0.0` | `1.0` | `5 F2P + 58 reg` | **`8/8` (100%)** | [`.zip`](docs/downloads/task_007.zip) |
| [`task_008`](tasks/task_008) | **Validated ParamType Pipeline & Multi-Error Diagnostics** | `hard` (`139.4`) · `hardening` | `types.py`, `core.py` | PASS | `0.0` | `1.0` | `5 F2P + 901 reg` | **`7/7` (100%)** | [`.zip`](docs/downloads/task_008.zip) |

> **Inspect Live Without Installing Anything:** Open the [**Live Interactive Workbench**](https://kabirroy12345.github.io/innodata-coding-task-factory/) to browse all `72` Harbor package files (`8 × 9`) with side-by-side diffs, replay the 4-stage Harbor dual-container Docker flow, compare verbatim NOP vs. Oracle logs side by side, verify symbol absence against Click's 17-module AST, and run live interactive feature simulators for every single task (`task_001`–`task_008`).

---

## System Architecture

```mermaid
flowchart LR
    subgraph L1["Layer 1 · Multi-Repo Ingestion & AST Intelligence"]
        A["Upstream Git Repo\n(pallets/click 8.5.1 @ cf19179\n· zod · jsoncpp)"] --> B["RepoAdapter Auto-Detection\nPythonPytest · TypeScriptVitest\nCppCMake"]
        B --> C["AST Code & Test Analyzer\n17 source modules · 43 test files\nSymbol Absence Verification"]
    end

    subgraph L2["Layer 2 · Synthesis, Quality Gate & Calibration"]
        C --> D["Spec, Test & Minimal Patch\nAnti-Spoiler QualityChecker\nSearch-and-Replace (<=3 retries)"]
        D --> E["DifficultyCalibrator\nDiff + AST + Test Complexity\nEasy / Medium / Hard + Tags"]
    end

    subgraph L3["Layer 3 · Worktree, AST Mutation & Packaging"]
        E --> F["Isolated Git Worktree\nBaseline F2P FAIL / P2P PASS\nPost-Patch PASS · git apply --check"]
        F --> G["Hunk-Scoped MutationTester\nAST Mutant Synthesis (ast.unparse)\n44 / 52 Mutants Killed (84.6%)"]
        G --> H["HarborPackageBuilder\nschema_version = 1.4 · LF Clean\nharbor lint 8 / 8 PASS"]
    end

    subgraph L4["Layer 4 · Harbor v0.25.0 Dual-Container Docker & Workbench"]
        H --> I["Container A · Agent Sandbox\nNOP (clean) or Oracle (solve.sh)\nZero access to /tests/"]
        I -->|"artifacts = ['/app/src']\n-> /logs/artifacts/app/src"| J["Container B · Separate Verifier\nFresh container · Syncs /app/src\nRuns pytest -> reward.txt"]
        J --> K["Static Data-Driven Workbench\nscripts/build_workbench_data.py\n8/8 Oracle 1.0 · 8/8 NOP 0.0"]
    end
```

---

## Three Engineering Pillars

### 1. Pluggable Multi-Repository Adapter Layer
Implemented in [`task-factory/app/adapters/repo_adapters.py`](task-factory/app/adapters/repo_adapters.py) and unit-tested in [`test_adapters_difficulty_mutation.py`](task-factory/tests/test_adapters_difficulty_mutation.py). `detect_adapter(repo_path)` inspects repository manifests and dispatches language-specific AST/regex parsing, Dockerfiles, and Harbor separate-verifier `test.sh` scripts without hardcoding Click.

| Adapter Class | Name | Detection Manifests | Base Docker Image | Test Runner | Exported Artifact Paths | Reference Target |
|---|---|---|---|---|---|---|
| `PythonPytestAdapter` | `python-pytest` | `pyproject.toml` / `setup.py` / `setup.cfg` | `python:3.12-slim` | `pytest` | `/app/src` | `pallets/click` |
| `TypeScriptVitestAdapter` | `typescript-vitest` | `package.json` + `tsconfig*.json` | `node:22-slim` | `npx vitest run` | `/app/src`, `/app/packages` | `colinhacks/zod` |
| `CppCMakeAdapter` | `cpp-cmake` | `CMakeLists.txt` | `gcc:13` | `ctest` | `/app/include`, `/app/src` | `open-source-parsers/jsoncpp` |

### 2. Algorithmic Difficulty & Taxonomy Calibration
Implemented in [`task-factory/app/generator/difficulty.py`](task-factory/app/generator/difficulty.py). Rather than stamping every task `"medium"`, `DifficultyCalibrator.calibrate()` computes a deterministic complexity score strictly from real unified-diff, AST, and test metrics:

```text
complexity_score =
    0.25 × added_lines      + 0.35 × deleted_lines   + 14.0 × (files_touched - 1)
  + 2.50 × diff_hunks       + 7.50 × new_classes     +  2.5 × new_functions
  + 1.40 × ast_branches     + 1.20 × feature_tests
```

- **Tier Cutoffs:** `easy` (`< 38.0`) &nbsp;&middot;&nbsp; `medium` (`38.0 – 71.99`) &nbsp;&middot;&nbsp; `hard` (`>= 72.0`)
- **Resulting Suite Spread:** `task_003` (`23.2`, Easy) &middot; `task_006` (`37.3`, Easy) &middot; `task_007` (`50.4`, Medium) &middot; `task_002` (`64.6`, Medium) &middot; `task_005` (`74.1`, Hard) &middot; `task_004` (`135.8`, Hard) &middot; `task_008` (`139.4`, Hard) &middot; `task_001` (`197.8`, Hard).

### 3. Hunk-Scoped AST Patch Mutation Auditing
Implemented in [`task-factory/app/harbor/mutation_tester.py`](task-factory/app/harbor/mutation_tester.py) and executed across all 8 tasks via [`scripts/run_mutation_audit.py`](scripts/run_mutation_audit.py). For each task, the engine applies `solution.patch` in an isolated worktree, parses modified files with Python `ast`, synthesizes targeted single-point mutations **strictly inside patched line ranges** (boolean/comparison inversions, arithmetic flips, return-value perturbations) via `ast.unparse()`, and executes `pytest` on `test_feature.py` to measure whether tests genuinely catch subtle logic bugs:

- **100% Mutation Kill Rate (`5` tasks):** `task_001` (`8/8`), `task_003` (`3/3`), `task_006` (`8/8`), `task_007` (`8/8`), `task_008` (`7/7`).
- **Honest Diagnostic Signal (`3` tasks):** `task_005` (`3/4 = 75.0%`), `task_002` (`5/8 = 62.5%`), and `task_004` (`2/6 = 33.3%`, where surviving mutants pinpoint defensive fallback branches in stream wrappers — proving the auditor reports real, uninflated coverage signal rather than rubber-stamping 100%).

---

## Deep-Dive Task Catalog (`tasks/`)

Expand any task below for exact introduced symbols, behavioral contract, patch footprint, and single-command Harbor Docker reproduction.

<details>
<summary><strong><code>task_001</code></strong> — CliRunner Virtual Filesystem &amp; Environment Sandbox &nbsp;<code>hard · 197.8 · feature · 8/8 mutants</code></summary>

- **Target Module:** `src/click/testing.py` &nbsp;|&nbsp; **Patch:** `8,964 B` &nbsp;|&nbsp; **Tests:** `5` F2P + `744` regression (`test_testing.py`, `test_options.py`, `test_stream_lifecycle.py`)
- **Novel Symbols:** `VirtualFileSystem`, `SandboxContext`, `CliRunner.isolated_filesystem_vfs()`
- **Contract:** Enables pure in-memory file-I/O testing (`mkdir`, `write_file`, `read_file`, `listdir`, `remove`) with automatic environment variable isolation and guaranteed restoration on exit or exception.
- **Reproduce:** `harbor run -p tasks/task_001 -a oracle -k 1`

</details>

<details>
<summary><strong><code>task_002</code></strong> — Interactive Prompt Auto-Correction Filter &nbsp;<code>medium · 64.6 · feature · 5/8 mutants</code></summary>

- **Target Modules:** `src/click/_termui_impl.py`, `src/click/termui.py` &nbsp;|&nbsp; **Patch:** `2,976 B` &nbsp;|&nbsp; **Tests:** `5` F2P + `265` regression (`test_termui.py`, `test_echo.py`)
- **Novel Symbols:** `suggest_similar_input()`, `click.prompt(..., auto_correction=True)`
- **Contract:** Uses stdlib `difflib` to suggest closest `click.Choice` candidates (`"Did you mean '...'?"`) on misspelled prompt input while degrading cleanly on non-Choice parameter types.
- **Reproduce:** `harbor run -p tasks/task_002 -a oracle -k 1`

</details>

<details>
<summary><strong><code>task_003</code></strong> — Interactive Prompt Retries with Custom Predicate Functions &nbsp;<code>easy · 23.2 · feature · 3/3 mutants</code></summary>

- **Target Module:** `src/click/termui.py` &nbsp;|&nbsp; **Patch:** `1,517 B` &nbsp;|&nbsp; **Tests:** `5` F2P + `265` regression (`test_termui.py`, `test_echo.py`)
- **Novel Symbols:** `click.prompt(..., predicate=None, retry_message=...)`
- **Contract:** Adds post-conversion domain validation retry loops with custom error messages while preserving Click defaults, type conversion errors, and predicate exception propagation.
- **Reproduce:** `harbor run -p tasks/task_003 -a oracle -k 1`

</details>

<details>
<summary><strong><code>task_004</code></strong> — Stream Lifecycle Event Hooks &amp; Auto-Cleanup Handlers &nbsp;<code>hard · 135.8 · hardening · 2/6 mutants</code></summary>

- **Target Modules:** `src/click/utils.py`, `src/click/core.py` &nbsp;|&nbsp; **Patch:** `6,418 B` &nbsp;|&nbsp; **Tests:** `6` F2P + `24` regression (`tests/test_utils/*`)
- **Novel Symbols:** `open_file(..., on_close=None)`, `Context.register_stream_cleanup()`
- **Contract:** Attaches idempotent close callbacks across `_LazyFile`, `_KeepOpenFile`, and wrapped file streams plus LIFO context teardown cleanup hooks resilient to exceptions inside handlers.
- **Reproduce:** `harbor run -p tasks/task_004 -a oracle -k 1`

</details>

<details>
<summary><strong><code>task_005</code></strong> — Progress Bar ETA Smoothing &amp; Custom Format Tokens &nbsp;<code>hard · 74.1 · feature · 3/4 mutants</code></summary>

- **Target Modules:** `src/click/_termui_impl.py`, `src/click/termui.py` &nbsp;|&nbsp; **Patch:** `3,384 B` &nbsp;|&nbsp; **Tests:** `6` F2P + `265` regression (`test_termui.py`, `test_echo.py`)
- **Novel Symbols:** `ProgressBar(..., eta_smoothing=None)`, `ProgressBar.register_token(name, func)`
- **Contract:** Adds validated `[0.0, 1.0]` exponential moving-average ETA smoothing and exception-safe custom template format tokens on `click.progressbar`.
- **Reproduce:** `harbor run -p tasks/task_005 -a oracle -k 1`

</details>

<details>
<summary><strong><code>task_006</code></strong> — HelpFormatter Deterministic Row Sorting &amp; Empty-Section Pruning &nbsp;<code>easy · 37.3 · hardening · 8/8 mutants</code></summary>

- **Target Module:** `src/click/formatting.py` &nbsp;|&nbsp; **Patch:** `2,289 B` &nbsp;|&nbsp; **Tests:** `4` F2P + `37` regression (`test_formatting.py`)
- **Novel Symbols:** `HelpFormatter.write_dl(..., sort_rows=False)`, `HelpFormatter.write_section_if_nonempty()`
- **Contract:** Adds deterministic case-insensitive row ordering (`sort_rows=True`), blank-entry pruning, and conditional section emission that suppresses empty headers cleanly.
- **Reproduce:** `harbor run -p tasks/task_006 -a oracle -k 1`

</details>

<details>
<summary><strong><code>task_007</code></strong> — ShellCompletion Candidate Deduplication, Priority &amp; Bounding &nbsp;<code>medium · 50.4 · feature · 8/8 mutants</code></summary>

- **Target Module:** `src/click/shell_completion.py` &nbsp;|&nbsp; **Patch:** `3,224 B` &nbsp;|&nbsp; **Tests:** `5` F2P + `58` regression (`test_shell_completion.py`)
- **Novel Symbols:** `CompletionItem(..., priority=0)`, `normalize_completions()`
- **Contract:** Introduces candidate priority metadata and deterministic normalization with case-sensitive/insensitive deduplication, missing-help backfilling from duplicate entries, descending priority sorting, and `max_items` bounding.
- **Reproduce:** `harbor run -p tasks/task_007 -a oracle -k 1`

</details>

<details>
<summary><strong><code>task_008</code></strong> — Validated ParamType Pipeline &amp; Multi-Error Diagnostics &nbsp;<code>hard · 139.4 · hardening · 7/7 mutants</code></summary>

- **Target Modules:** `src/click/types.py`, `src/click/core.py` &nbsp;|&nbsp; **Patch:** `6,127 B` &nbsp;|&nbsp; **Tests:** `5` F2P + `901` regression (`test_basic.py`, `test_arguments.py`, `test_options.py`)
- **Novel Symbols:** `ValidationRule`, `ValidatedParamType`, `Parameter.add_validator()`
- **Contract:** Implements an immutable fluent parameter validation pipeline supporting pre-validation `transform`, multi-rule error aggregation (`collect_all_errors=True`, joined by `"; "`) vs. fail-fast mode, structured `to_info_dict()`, and fluent `Parameter.add_validator()` chaining across `Option`/`Argument` with `multiple=True`.
- **Reproduce:** `harbor run -p tasks/task_008 -a oracle -k 1`

</details>

---

## Engineering Audit Log: Real Bugs Caught & Fixed

Running real Docker containers and automated AST/browser checks surfaced three genuine engineering defects. Every issue was fixed at its root cause (with historical pre-fix logs preserved transparently in [`validation_runs/`](validation_runs/)):

| ID | Discovery Gate | Root Cause | Permanent Root-Cause Fix |
|---|---|---|---|
| **`CORR-1`** | Baseline Pytest Collection (`task_001`, `task_002`) | Top-level imports of not-yet-implemented symbols raised `ImportError` during collection (`0` tests collected). | Scoped new-symbol imports inside individual test functions without weakening any assertion. Both tasks now collect `5/5`, fail `5/5` on baseline, and pass `5/5` post-patch. |
| **`CORR-2`** | Harbor `v0.25.0` Separate-Verifier Docker (`task_001`–`task_005`) | Oracle trials applied `solution.patch` cleanly (`0` exceptions) yet scored `0.0` because `verifier.environment_mode = "separate"` boots a fresh verifier container and `task.toml` declared no `artifacts`. | Added `artifacts = ["/app/src"]` in `task.toml`, synced `/logs/artifacts/app/src` in `tests/test.sh`, and updated [`package_builder.py`](task-factory/app/harbor/package_builder.py). Retained strict separate isolation (`0` lint warnings) and lifted all Oracle trials to `1.0`. |
| **`CORR-3`** | Live AST Baseline Symbol Verifier (`task_008`) | Automated QA caught that `CompositeParamType` already existed in baseline `src/click/types.py` (used by `Tuple`), causing silent class shadowing in `task_008`. | Renamed `task_008`'s class cleanly to `ValidatedParamType` (verified 100% absent at `cf19179` alongside `ValidationRule` & `Parameter.add_validator`), then re-ran `harbor lint`, Docker NOP/Oracle, and AST mutation testing (`7/7 = 100%`). |

---

## Evaluator Quickstart & Reproduction

### Option A — Zero-Setup Live Inspection (Recommended)
Open **[https://kabirroy12345.github.io/innodata-coding-task-factory/](https://kabirroy12345.github.io/innodata-coding-task-factory/)** in any browser to inspect all 8 packages, 21 verbatim Docker logs, AST module index, mutation scores, multi-repo adapters, and interactive simulators with zero local setup.

### Option B — Local CLI & Real Docker Harbor Reproduction

```bash
# 1. Clone and install pinned dependencies (Linux / macOS / WSL2 with Docker running)
git clone https://github.com/Kabirroy12345/innodata-coding-task-factory.git
cd innodata-coding-task-factory

python3 -m venv .venv && source .venv/bin/activate
pip install -r task-factory/requirements.txt
harbor --version   # Expected: 0.25.0

# 2. Lint all 8 Harbor schema 1.4 packages (expected: 8/8 PASS, 0 warnings)
for t in task_001 task_002 task_003 task_004 task_005 task_006 task_007 task_008; do
  harbor lint "tasks/$t"
done

# 3. Reproduce real Docker NOP (0.0) & Oracle (1.0) trials on any task
harbor run -p tasks/task_008 -a nop    -k 1 -o validation_runs_repro/task_008/nop    -y
harbor run -p tasks/task_008 -a oracle -k 1 -o validation_runs_repro/task_008/oracle -y

# 4. Clone the exact pinned Click 8.5.1 baseline (read-only input)
git clone -c core.autocrlf=false -c core.filemode=false https://github.com/pallets/click.git upstream/click
git -C upstream/click checkout --detach cf19179e8e2fd54c601378cec9e0d21bb12b6fb1

# 5. Run all 9 task-factory unit & integration tests (expected: 9 passed)
cd task-factory && python -m pytest -v && cd ..

# 6. Execute real AST patch mutation audit across all 8 tasks
python scripts/run_mutation_audit.py

# 7. Rebuild docs/data.json & all 8 downloadable Harbor .zip archives
python scripts/build_workbench_data.py
```

---

## Repository Blueprint

```text
innodata-coding-task-factory/
├── README.md                                        # Flagship overview, benchmark matrix & reproduction guide
├── FINAL_VALIDATION_SUMMARY.md                      # Executive validation sign-off
├── Innodata_Coding_Task_Factory_Solution_Deck.pdf   # Official 11-slide Grand Finale presentation deck
├── assets/
│   └── readme-banner.svg                            # Bespoke vector crest & live telemetry banner
├── task-factory/                                    # Runnable automated Coding Task Factory
│   ├── app/
│   │   ├── adapters/repo_adapters.py                # PythonPytest, TypeScriptVitest, CppCMake adapters
│   │   ├── analyzer/                                # AST code analyzer, test mapper, feature discovery
│   │   ├── generator/                               # Spec, instruction, test, solution, DifficultyCalibrator
│   │   ├── git/                                     # Isolated Git worktree & unified patch manager
│   │   ├── harbor/                                  # Harbor 0.25.0 builder, adapter, AST MutationTester
│   │   ├── llm/                                     # Provider-independent litellm client (key-redacted)
│   │   └── reporting/                               # Structured JSON & Markdown telemetry generators
│   ├── tests/                                       # 9/9 passing unit & integration tests
│   ├── run.py                                       # CLI entrypoint (--dry-run & full generation)
│   └── .env.example                                 # Credential template (zero secrets committed)
├── tasks/                                           # 8 Docker-verified Harbor v0.25.0 packages (task_001..008)
├── validation_runs/                                 # 21 genuine Docker NOP & Oracle trial artifacts
├── reports/
│   ├── mutation_validation_report.json              # Executed AST mutation audit (44/52 = 84.6%)
│   ├── final_harbor_validation_report.{json,md}     # Machine-extracted Harbor Docker telemetry
│   └── repository_analysis.json                     # Full 17-module, 43-test-file Click cf19179 AST index
├── scripts/
│   ├── run_mutation_audit.py                        # Reproducible 8-task AST mutation runner
│   └── build_workbench_data.py                      # Programmatic docs/data.json & .zip archive builder
├── docs/                                            # Always-on static GitHub Pages interactive workbench
│   ├── index.html · app.js · styles.css · data.json
│   └── downloads/task_001.zip ... task_008.zip
└── documentation/                                   # Technical report, architecture, demo script & checklists
```

---

## Team Pika-Pika-Pikachu

| Role | Member |
|---|---|
| **Team Leader** | **Pulkit Agrawal** |
| **Core Engineer** | **Kabir Roy** |
| **Core Engineer** | **Tejas Ranjeet** |
| **Core Engineer** | **Aritra Mahanty** |

---

<div align="center">
  <sub>
    <strong>Innodata AI Hackathon 2026 &middot; Track 1: Coding Task Factory</strong><br/>
    Target Baseline: <code>pallets/click</code> v8.5.1 (<code>cf19179e8e2fd54c601378cec9e0d21bb12b6fb1</code>, BSD-3-Clause) &middot;
    Harbor <code>v0.25.0</code> (Schema <code>1.4</code>) &middot; Docker Engine <code>29.1.3</code><br/>
    <a href="https://kabirroy12345.github.io/innodata-coding-task-factory/">Launch Live Interactive Workbench &rarr;</a>
  </sub>
</div>
