# Innodata AI Hackathon — Track 1: Coding Task Factory

Automated AI Coding Task Factory that analyzes an open-source repository, discovers genuinely new feature opportunities, synthesizes self-contained specifications, fail-to-pass feature tests, pass-to-pass regression mappings, and verified reference patches, and packages reproducible **Harbor `0.25.0`** benchmark tasks.

- **Target Repository:** `https://github.com/pallets/click.git` (`Click 8.5.1`)
- **Baseline Commit:** `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`
- **Harbor Version:** `0.25.0` (`schema_version = "1.4"`, `verifier.environment_mode = "separate"`, `artifacts = ["/app/src"]`)
- **Validation Status:** **READY** — `5/5` `harbor lint` PASS, `5/5` Docker NOP reward `0.0`, `5/5` Docker Oracle reward `1.0`, `6/6` task-factory tests passing.

---

## Generated Benchmark Tasks (`tasks/`)

| Task ID | Feature Title | Target Modules | Feature Tests | NOP Reward | Oracle Reward |
|---|---|---|---:|---:|---:|
| `task_001` | CliRunner Virtual Filesystem and Environment Sandbox | `src/click/testing.py` | 5 | `0.0` | `1.0` |
| `task_002` | Interactive Prompt Auto-Correction Filter | `src/click/_termui_impl.py`, `src/click/termui.py` | 5 | `0.0` | `1.0` |
| `task_003` | Interactive Prompt Retries with Custom Predicate Functions | `src/click/termui.py` | 5 | `0.0` | `1.0` |
| `task_004` | Stream Lifecycle Event Hooks and Auto-Cleanup Handlers | `src/click/utils.py`, `src/click/core.py` | 6 | `0.0` | `1.0` |
| `task_005` | Progress Bar ETA Smoothing and Custom Format Tokens | `src/click/_termui_impl.py`, `src/click/termui.py` | 6 | `0.0` | `1.0` |

---

## Submission Directory Layout

```text

├── README.md                          # Project overview, setup, and validation instructions
├── FINAL_VALIDATION_SUMMARY.md        # Executive summary of Phase 4 Docker validation
├── task-factory/                      # Runnable Coding Task Factory source code & tests (no .env secrets)
├── tasks/                             # Five Harbor 0.25.0 task packages (task_001 .. task_005)
├── reports/                           # Analysis, generation, patch/test checks, and final Harbor reports
│   ├── repository_analysis.json
│   ├── feature_candidates.json
│   ├── selected_features.json
│   ├── task_generation_report.{json,md}
│   ├── test_verification_report.json
│   ├── patch_verification_report.json
│   └── final_harbor_validation_report.{json,md}
├── documentation/                     # Technical report, validation report, checklist, demo & slides outline
└── validation_runs/                   # Genuine Docker Harbor NOP & Oracle logs/results for all 5 tasks
```

---

## Setup & Installation

```bash
# 1. Create a Python 3.12 virtual environment and install dependencies
python3 -m venv .venv
source .venv/bin/activate
pip install -r task-factory/requirements.txt
pip check
harbor --version   # Expected: 0.25.0

# 2. Clone the exact Click baseline (required only if re-running the task factory)
git clone https://github.com/pallets/click.git upstream/click
git -C upstream/click checkout --detach cf19179e8e2fd54c601378cec9e0d21bb12b6fb1

# 3. Configure LLM credentials only if generating new tasks
cp task-factory/.env.example task-factory/.env
# Edit .env with LLM_PROVIDER, LLM_MODEL, and LLM_API_KEY
```

---

## Running the Task Factory & Tests

```bash
# Run task-factory unit & integration tests (expected: 6 passed)
cd task-factory
pytest -v

# Dry-run the task factory without LLM calls
python run.py --dry-run --num-tasks 5

# Full task-generation pipeline (requires .env LLM credentials)
python run.py --repository ../upstream/click --num-tasks 5
```

---

## Linting & Docker-Based Harbor Validation

Requires a running Docker daemon (verified on Ubuntu 24.04.3 LTS with Docker Engine `29.1.3` and Compose `2.40.3`).

```bash
# Lint all five task packages
for t in task_001 task_002 task_003 task_004 task_005; do
  harbor lint "tasks/$t"
done

# Run NOP validation (expected reward: 0.0)
harbor run -p tasks/task_001 -a nop -k 1 -o validation_runs/task_001/nop --no-delete -y

# Run Oracle validation (expected reward: 1.0)
harbor run -p tasks/task_001 -a oracle -k 1 -o validation_runs/task_001/oracle --no-delete -y
```

---

## Completion Status
- **Completed:** Repository analysis, feature discovery, 5 Harbor `0.25.0` task packages, baseline error fixes (`task_001`, `task_002`), separate-verifier artifact handoff (`artifacts = ["/app/src"]`), `5/5` `harbor lint`, `5/5` Docker NOP (`0.0`), `5/5` Docker Oracle (`1.0`), `6/6` task-factory tests, and all technical/validation reports.
- **Not Applicable (Local):** Visual Google Slides export (full 11-slide content is provided in `documentation/PRESENTATION_OUTLINE.md`).
- **Pending:** None.

