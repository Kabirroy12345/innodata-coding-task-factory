<div align="center">

# Automated AI Coding Task Factory
### Innodata AI Hackathon 2026 — Track 1: Coding Task Factory

[![Track](https://img.shields.io/badge/Innodata%20Hackathon%202026-Track%201%3A%20Coding%20Task%20Factory-0b4a8b?style=for-the-badge)](https://github.com/Kabirroy12345/innodata-coding-task-factory)
[![Target Repo](https://img.shields.io/badge/Target-pallets%2Fclick%208.5.1-1d63b8?style=for-the-badge&logo=python&logoColor=white)](https://github.com/pallets/click/commit/cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)
[![Harbor](https://img.shields.io/badge/Harbor-v0.25.0%20(schema%201.4)-ea580c?style=for-the-badge)](https://github.com/Kabirroy12345/innodata-coding-task-factory/tree/main/tasks)

[![Harbor Lint](https://img.shields.io/badge/harbor%20lint-5%2F5%20PASS-16a34a?style=flat-square)](reports/final_harbor_validation_report.md)
[![Docker NOP](https://img.shields.io/badge/Docker%20NOP-5%2F5%20Reward%200.0-ea580c?style=flat-square)](reports/final_harbor_validation_report.md)
[![Docker Oracle](https://img.shields.io/badge/Docker%20Oracle-5%2F5%20Reward%201.0-16a34a?style=flat-square)](reports/final_harbor_validation_report.md)
[![Factory Tests](https://img.shields.io/badge/Factory%20Tests-6%2F6%20PASS-16a34a?style=flat-square)](task-factory/tests)
[![Status](https://img.shields.io/badge/Submission%20Status-READY-15803d?style=flat-square)](FINAL_VALIDATION_SUMMARY.md)

**An automated, provider-independent Python pipeline that ingests an untouched upstream repository (`pallets/click` v8.5.1 @ `cf19179...`), discovers genuinely novel feature tasks via AST analysis, verifies fail-to-pass & regression tests in isolated Git worktrees, and emits Docker-validated Harbor `v0.25.0` benchmark packages.**

[**Live Interactive Workbench**](https://kabirroy12345.github.io/innodata-coding-task-factory/) &bull;
[Solution Deck PDF](Innodata_Coding_Task_Factory_Solution_Deck.pdf) &bull;
[Final Validation Summary](FINAL_VALIDATION_SUMMARY.md) &bull;
[Harbor Docker Report](reports/final_harbor_validation_report.md) &bull;
[Technical Report](documentation/TECHNICAL_REPORT.md) &bull;
[Submission Checklist](documentation/FINAL_SUBMISSION_CHECKLIST.md)

</div>

---

## Team

| Role | Name |
|---|---|
| **Team Leader** | **Pulkit Agrawal** |
| **Team Member** | **Kabir Roy** |
| **Team Member** | **Tejas Ranjeet** |
| **Team Member** | **Aritra Mahanty** |

---

## Verified Harbor v0.25.0 Docker Validation Matrix

All five tasks were validated **sequentially in real Docker containers** (Docker Engine `29.1.3`, Docker Compose `2.40.3`, WSL2 Ubuntu `24.04.3 LTS`, Python `3.12.3`, Harbor `0.25.0`, Pytest `9.2.0`) against untouched **Pallets Click `8.5.1`** (`cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`, where `2,356` baseline tests pass with `0` failures).

| Task ID | Feature Title | Target Modules | `harbor lint` | Docker NOP Reward | NOP Verifier Result | Docker Oracle Reward | Oracle Verifier Result | NOP/Oracle Checksum |
|---|---|---|---:|---:|---|---:|---|---:|
| [`task_001`](tasks/task_001) | **CliRunner Virtual Filesystem & Environment Sandbox** | `src/click/testing.py` | **PASS** | **`0.0`** | `5 failed, 744 passed, 1 skipped` | **`1.0`** | `749 passed, 1 skipped` | Exact Match |
| [`task_002`](tasks/task_002) | **Interactive Prompt Auto-Correction Filter** | `src/click/_termui_impl.py`, `src/click/termui.py` | **PASS** | **`0.0`** | `5 failed, 265 passed, 23 skipped` | **`1.0`** | `270 passed, 23 skipped` | Exact Match |
| [`task_003`](tasks/task_003) | **Interactive Prompt Retries with Custom Predicates** | `src/click/termui.py` | **PASS** | **`0.0`** | `5 failed, 265 passed, 23 skipped` | **`1.0`** | `270 passed, 23 skipped` | Exact Match |
| [`task_004`](tasks/task_004) | **Stream Lifecycle Event Hooks & Auto-Cleanup** | `src/click/utils.py`, `src/click/core.py` | **PASS** | **`0.0`** | `6 failed, 24 passed` | **`1.0`** | `30 passed` | Exact Match |
| [`task_005`](tasks/task_005) | **Progress Bar ETA Smoothing & Custom Format Tokens** | `src/click/_termui_impl.py`, `src/click/termui.py` | **PASS** | **`0.0`** | `6 failed, 265 passed, 23 skipped` | **`1.0`** | `271 passed, 23 skipped` | Exact Match |

> **Totals:** `5/5` Harbor Lint PASS (`0` warnings) &bull; `5/5` Docker NOP = `0.0` (`0` exceptions) &bull; `5/5` Docker Oracle = `1.0` (`0` exceptions) &bull; `27/27` new fail-to-pass assertions verified &bull; `1,563` regression test executions with **`0` regressions** &bull; `6/6` task-factory tests passing.
>
> Full machine-extracted telemetry (trial IDs, UTC timestamps, SHA-256 task checksums, initial vs. final runs, and raw container logs) is archived in [`reports/final_harbor_validation_report.json`](reports/final_harbor_validation_report.json), [`reports/final_harbor_validation_report.md`](reports/final_harbor_validation_report.md), and [`validation_runs/`](validation_runs/).

---

## System Architecture & Dual-Container Isolation

```mermaid
flowchart LR
    subgraph L1["Layer 1: Ingestion & AST Intelligence"]
        A["Upstream Click 8.5.1\n(cf19179... clean HEAD)"] --> B["RepositoryAnalyzer\n& CodeAnalyzer (Python ast)\n17 modules · 43 test files"]
        B --> C["FeatureDiscoveryEngine\n12+ candidates -> AST novelty check\nDedup -> 5 distinct tasks"]
    end

    subgraph L2["Layer 2: LLM Generation & Quality Gate"]
        C --> D["TaskGenerator &\nInstructionGenerator\nAnti-spoiler TaskQualityChecker"]
        D --> E["TestGenerator\nScoped F2P + AST-mapped P2P"]
        E --> F["SolutionGenerator\nMinimal search-and-replace\n(<=3 error-feedback retries)"]
    end

    subgraph L3["Layer 3: Worktree & Harbor Packaging"]
        F --> G["Isolated Git Worktree\nBaseline F2P FAIL / P2P PASS\nPost-patch F2P+P2P PASS\ngit apply --check PASS"]
        G --> H["HarborPackageBuilder\nschema_version = 1.4\nLF-normalized · harbor lint PASS"]
    end

    subgraph L4["Layer 4: Harbor v0.25.0 Separate-Verifier Docker"]
        H --> I["Container A: Agent Sandbox\nNOP (untouched) or Oracle (solve.sh)\nNo access to /tests/"]
        I -->|"Collect /app/src\n-> /logs/artifacts"| J["Container B: Fresh Verifier\nenvironment_mode = separate\nSyncs /logs/artifacts/app/src\nRuns pytest -> reward.txt"]
        J --> K["Verified Matrix\n5/5 NOP = 0.0\n5/5 Oracle = 1.0"]
    end
```

### Why This Design Stands Out
- **Zero Hand-Crafted Tasks & AST-Verified Novelty:** Parses all 17 Click modules file-by-file with Python's `ast`, checks every proposed symbol against the baseline symbol table, and guarantees substantive behavioral diversity across 5 distinct Click subsystems.
- **Minimal Search-and-Replace Patching in Isolated Git Worktrees:** Never mutates `upstream/click` and never suffers LLM truncation on 3,800-line modules like `src/click/core.py`. Patches stay crisp (`1.5 KB–9.0 KB`) and pass `git apply --check` against a fresh baseline checkout.
- **Tamper-Proof Harbor `v0.25.0` Separate-Verifier Isolation:** Keeps `verifier.environment_mode = "separate"` (satisfying Harbor `0.25.0`'s strict `shared-verifier` lint rule with `0` warnings) while explicitly transferring only `/app/src` via `artifacts = ["/app/src"]` into a fresh grading container — preventing evaluated AI agents from seeing `solution/` or modifying `tests/`.
- **Provider-Independent & Secret-Safe:** Powered by `litellm` configured via `.env` (`LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`) with retries, automatic key redaction in logs, and zero secrets committed.

---

## Five Substantively Distinct Tasks (`tasks/`)

1. **[`task_001`](tasks/task_001) — CliRunner Virtual Filesystem & Environment Sandbox** (`src/click/testing.py`)
   - Introduces in-memory `VirtualFileSystem`, `SandboxContext`, and `CliRunner.isolated_filesystem_vfs()` so CLI file-I/O tests execute purely in RAM with automatic environment variable restoration.
   - `5` fail-to-pass tests &bull; `744` regression tests (`test_testing.py`, `test_options.py`, `test_stream_lifecycle.py`) &bull; `8,964 B` patch.
2. **[`task_002`](tasks/task_002) — Interactive Prompt Auto-Correction Filter** (`src/click/_termui_impl.py`, `src/click/termui.py`)
   - Adds stdlib `difflib`-based `suggest_similar_input()` and an `auto_correction=True` flag on `click.prompt` to display `"Did you mean ...?"` hints on misspelled `click.Choice` inputs while gracefully falling back on non-Choice types.
   - `5` fail-to-pass tests &bull; `265` regression tests (`test_termui.py`, `test_echo.py`) &bull; `2,976 B` patch.
3. **[`task_003`](tasks/task_003) — Interactive Prompt Retries with Custom Predicate Functions** (`src/click/termui.py`)
   - Extends `click.prompt` with optional `predicate` callable and `retry_message` parameters for post-conversion domain validation loops while preserving default values and exception propagation.
   - `5` fail-to-pass tests &bull; `265` regression tests (`test_termui.py`, `test_echo.py`) &bull; `1,517 B` patch.
4. **[`task_004`](tasks/task_004) — Stream Lifecycle Event Hooks & Auto-Cleanup Handlers** (`src/click/utils.py`, `src/click/core.py`)
   - Adds idempotent `on_close` callbacks to `open_file` (covering `_LazyFile`, `_KeepOpenFile`, and wrapped file streams) plus LIFO `Context.register_stream_cleanup()` teardown hooks.
   - `6` fail-to-pass tests &bull; `24` regression tests (`tests/test_utils/*`) &bull; `6,418 B` patch.
5. **[`task_005`](tasks/task_005) — Progress Bar ETA Smoothing & Custom Format Tokens** (`src/click/_termui_impl.py`, `src/click/termui.py`)
   - Adds validated `eta_smoothing` (`0.0–1.0`) exponential rate blending and exception-safe `ProgressBar.register_token(name, func)` custom template format tokens.
   - `6` fail-to-pass tests &bull; `265` regression tests (`test_termui.py`, `test_echo.py`) &bull; `3,384 B` patch.

---

## Engineering Rigor: Root-Cause Fixes Verified in Docker

Running real containerized Harbor `0.25.0` trials surfaced two genuine issues that static checks missed. Both were diagnosed, fixed at the root cause, and documented transparently (with historical pre-fix logs preserved alongside final passing runs):

1. **`CORR-1` — Resolved Baseline Pytest Collection Errors (`task_001`, `task_002`):**
   - *Root Cause:* Top-level imports of not-yet-implemented symbols (`VirtualFileSystem`/`SandboxContext` and `suggest_similar_input`) raised `ImportError` during pytest collection (`0` tests collected, `1 error`).
   - *Fix:* Scoped new-symbol imports inside individual test functions (and passed `auto_correction=True` explicitly in `task_002`'s non-Choice edge-case test) without weakening any assertion. Both tasks now collect `5/5` tests cleanly, fail `5/5` functionally on baseline, and pass `5/5` post-patch.
2. **`CORR-2` — Fixed Harbor `0.25.0` Separate-Verifier Artifact Handoff (`task_001`–`task_005` & `HarborPackageBuilder`):**
   - *Root Cause:* Initial Docker Oracle trials applied `solution.patch` cleanly (`0` exceptions) yet scored `0.0` because `verifier.environment_mode = "separate"` launches a fresh verifier container and `task.toml` declared no `artifacts`.
   - *Fix:* Added `artifacts = ["/app/src"]` in `task.toml`, synced `/logs/artifacts/app/src` into `/app/src` in `tests/test.sh`, and updated [`task-factory/app/harbor/package_builder.py`](task-factory/app/harbor/package_builder.py). This retained full separate-verifier isolation and `0` lint warnings while bringing all `5/5` Oracle trials to `1.0` and confirming `5/5` NOP trials at `0.0` with identical task checksums.

---

## Quickstart & Judge Reproduction Guide

### 1. Environment Setup (Linux / macOS / WSL2 with Docker running)
```bash
git clone https://github.com/Kabirroy12345/innodata-coding-task-factory.git
cd innodata-coding-task-factory

python3 -m venv .venv
source .venv/bin/activate
pip install -r task-factory/requirements.txt
pip check
harbor --version   # Expected: 0.25.0
```

### 2. Verify All 5 Task Packages with `harbor lint`
```bash
for t in task_001 task_002 task_003 task_004 task_005; do
  harbor lint "tasks/$t"
done
```

### 3. Reproduce Docker-Based Harbor NOP (`0.0`) & Oracle (`1.0`) Validation
```bash
# Baseline NOP check (expected reward: 0.0)
harbor run -p tasks/task_001 -a nop -k 1 -o validation_runs_repro/task_001/nop --no-delete -y

# Reference Oracle check (expected reward: 1.0)
harbor run -p tasks/task_001 -a oracle -k 1 -o validation_runs_repro/task_001/oracle --no-delete -y

# Inspect recorded validation trials interactively
harbor view validation_runs/task_001/oracle
```

### 4. Run the Task-Factory Test Suite & Dry-Run Pipeline
```bash
# Clone the exact pinned Click 8.5.1 baseline (read-only input to the factory)
git clone -c core.autocrlf=false -c core.filemode=false https://github.com/pallets/click.git upstream/click
git -C upstream/click checkout --detach cf19179e8e2fd54c601378cec9e0d21bb12b6fb1

# Run all 6 unit & integration tests (expected: 6 passed)
cd task-factory
python -m pytest -v

# Dry-run AST & test analysis without LLM API calls
python run.py --repository ../upstream/click --num-tasks 5 --dry-run

# Full LLM generation run (optional — requires configuring .env from .env.example)
cp .env.example .env
python run.py --repository ../upstream/click --num-tasks 5
```

---

## Repository Structure & Key Deliverables

```text
innodata-coding-task-factory/
├── README.md                                        # Project overview, architecture, & reproduction guide
├── FINAL_VALIDATION_SUMMARY.md                      # Executive validation verdict (READY)
├── Innodata_Coding_Task_Factory_Solution_Deck.pdf   # Official 11-slide hackathon deck (1.27 MB)
├── task-factory/                                    # Runnable automated Coding Task Factory
│   ├── app/
│   │   ├── analyzer/                                # Repository, AST code, test, & feature discovery
│   │   ├── generator/                               # Spec, instruction, test, solution, & quality gates
│   │   ├── git/                                     # Isolated Git worktree & unified patch manager
│   │   ├── harbor/                                  # Harbor 0.25.0 builder, adapter, & validator
│   │   ├── llm/                                     # Provider-independent litellm client & prompts
│   │   └── reporting/                               # JSON & Markdown report generators
│   ├── tests/                                       # 6/6 passing unit & integration tests
│   ├── run.py                                       # CLI entrypoint
│   ├── requirements.txt                             # Pinned dependencies (harbor==0.25.*, pytest>=8)
│   └── .env.example                                 # Credential template (zero secrets committed)
├── tasks/                                           # Five Harbor 0.25.0 packages (task_001 .. task_005)
│   └── task_001/ ... task_005/                      # instruction.md, task.toml, environment/, solution/, tests/
├── reports/                                         # Complete pipeline & validation telemetry
│   ├── repository_analysis.json
│   ├── feature_candidates.json
│   ├── selected_features.json
│   ├── task_generation_report.{json,md}
│   ├── test_verification_report.json                # Historical Phase 3 baseline check (preserved)
│   ├── patch_verification_report.json               # Historical Phase 3 patch check (preserved)
│   └── final_harbor_validation_report.{json,md}     # Consolidated Phase 4 Docker Harbor evidence
├── documentation/                                   # Full technical & submission documentation
│   ├── TECHNICAL_REPORT.md
│   ├── VALIDATION_REPORT.md
│   ├── FINAL_SUBMISSION_CHECKLIST.md
│   ├── TECHNICAL_ARCHITECTURE.md
│   ├── ENVIRONMENT_SETUP.md
│   ├── DEMO_SCRIPT.md
│   └── PRESENTATION_OUTLINE.md
└── validation_runs/                                 # Genuine Harbor Docker NOP & Oracle trial artifacts
    └── task_001/ ... task_005/                      # Both initial (pre-CORR-2) and final confirmed runs
```

---

<div align="center">
  <strong>Target Baseline:</strong> <code>pallets/click</code> v8.5.1 (<code>cf19179e8e2fd54c601378cec9e0d21bb12b6fb1</code>, BSD-3-Clause) &bull;
  <strong>Framework:</strong> Harbor <code>v0.25.0</code> &bull;
  <strong>Status:</strong> READY
</div>
