# ShellCompletion Candidate Deduplication, Priority Ordering, and Bounding

**Task ID:** `task_007`  
**Target Repository:** `https://github.com/pallets/click.git` (`cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`)

## Feature Objective

Extend Click's shell completion subsystem in src/click/shell_completion.py with candidate deduplication (with help metadata backfilling), priority-based ordering, and bounded result counts via normalize_completions and ShellComplete.get_filtered_completions.

## Requirements

- Add normalize_completions(items, *, deduplicate=True, case_sensitive=True, max_items=None, sort_by_priority=False) in src/click/shell_completion.py.
- When deduplicate=True, deduplicate CompletionItem entries by (item.type, value_key) preserving first occurrence order and backfilling missing help text from subsequent duplicates.
- Support case-insensitive deduplication when case_sensitive=False while keeping items with distinct types (e.g. 'file' vs 'plain') separate.
- When sort_by_priority=True, sort descending by numeric item.priority metadata (default 0.0 when omitted or non-numeric) with alphabetical tie-breaking by value.
- Validate max_items >= 0 (raising ValueError for negative values) and truncate output to max_items when provided.
- Add ShellComplete.get_filtered_completions(args, incomplete, ...) delegating to get_completions and normalize_completions.

## Expected Behavior

- Duplicate CompletionItem values collapse into one entry while preserving any non-empty help string from later duplicates.
- Items with higher numeric priority appear first when sort_by_priority=True, and ties sort alphabetically.
- Passing max_items=2 caps results to 2 items; passing max_items=-1 raises ValueError.
- ShellComplete.get_filtered_completions integrates directly with custom shell_complete callbacks on Click commands.

## Acceptance Criteria

- All existing Click shell completion tests pass without regressions.
- normalize_completions handles deduplication, help backfilling, case sensitivity, priority sorting, and max_items bounds accurately.
- ShellComplete.get_filtered_completions filters live command completions end-to-end.

## Edge Cases & Error Handling

- max_items=0 returns an empty list rather than full items.
- Non-numeric priority metadata (e.g., 'high' or None) safely defaults to 0.0 without raising TypeError.
- Items with the same value but different item.type ('dir' vs 'plain') are not collapsed.

## Relevant Source Modules

- `src/click/shell_completion.py`
