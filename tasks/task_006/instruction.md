# HelpFormatter Deterministic Row Sorting and Empty-Section Pruning

**Task ID:** `task_006`  
**Target Repository:** `https://github.com/pallets/click.git` (`cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`)

## Feature Objective

Harden Click's HelpFormatter in src/click/formatting.py with deterministic case-insensitive definition-list sorting and automatic empty-section pruning so dynamically assembled CLI help output never emits dangling headings or unstable row ordering.

## Requirements

- Extend HelpFormatter.write_dl with an optional boolean parameter sort_rows (default False) that sorts rows case-insensitively by stripped term text when enabled.
- Add HelpFormatter.write_section_if_nonempty(name, rows, col_max=30, col_spacing=2, sort_rows=False) -> bool that filters out rows where both term and description are empty or whitespace-only.
- When no non-blank rows remain, write_section_if_nonempty must leave the formatter buffer completely untouched and return False.
- When one or more non-blank rows exist, write_section_if_nonempty must emit the section heading and indented definition list and return True.

## Expected Behavior

- HelpFormatter.write_dl with sort_rows=False preserves existing input order identically.
- HelpFormatter.write_dl with sort_rows=True orders ('--zeta', ...), ('--Alpha', ...), ('--beta', ...) as --Alpha, --beta, --zeta.
- HelpFormatter.write_section_if_nonempty('Options', []) returns False and leaves getvalue() unchanged.
- HelpFormatter.write_section_if_nonempty('Options', [('', '  ')]) prunes blank rows, writes nothing, and returns False.

## Acceptance Criteria

- Existing Click formatting tests pass without regressions.
- write_dl(..., sort_rows=True) sorts deterministically regardless of case or leading whitespace.
- write_section_if_nonempty returns False and writes zero characters when all rows are blank or empty.
- write_section_if_nonempty returns True and writes only non-blank rows inside the titled section.

## Edge Cases & Error Handling

- Generator/iterator inputs passed to write_section_if_nonempty must be consumed safely in a single pass.
- Rows with a non-empty term and empty description must be preserved rather than pruned.
- Existing buffer contents before a pruned section must remain unmodified (no extra blank newline).

## Relevant Source Modules

- `src/click/formatting.py`
