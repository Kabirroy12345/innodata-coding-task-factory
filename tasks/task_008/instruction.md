# Validated ParamType Pipeline and Multi-Error Diagnostics

**Task ID:** `task_008`  
**Target Repository:** `https://github.com/pallets/click.git` (`cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`)

## Feature Objective

Implement a composable parameter validation pipeline across src/click/types.py and src/click/core.py via ValidationRule, ValidatedParamType, and Parameter.add_validator so CLI options and arguments can chain multiple type-safe validation checks and optionally aggregate all diagnostic failures at once.

## Requirements

- Add ValidationRule(check, message="Validation failed for value '{value}'.", *, name='rule', catch_exceptions=True) in src/click/types.py with a validate(value) -> str | None method that formats {value} and {name} placeholders on failure and safely catches exceptions from check when catch_exceptions=True.
- Add ValidatedParamType(base_type, rules=(), *, collect_all_errors=True, transform=None, name=None) subclassing ParamType in src/click/types.py.
- ValidatedParamType.convert must first convert via base_type.convert, apply optional transform, then evaluate every rule in order; when collect_all_errors=True it must aggregate all failure messages joined by '; ' into a single BadParameter via self.fail, and when False it must fail fast on the first rule.
- ValidatedParamType must expose fluent immutable chaining via with_rule(...) and structured introspection via to_info_dict() including base_type, rule_count, rule_names, and collect_all_errors.
- Add Parameter.add_validator(check, message=..., *, name='validator', collect_all_errors=True) -> Parameter in src/click/core.py that wraps or extends self.type with ValidatedParamType and returns self.

## Expected Behavior

- When multiple rules fail under collect_all_errors=True, BadParameter includes all rule messages separated by '; '.
- When collect_all_errors=False, only the first failing rule message is reported.
- Transform runs after base_type conversion and before validation rules (e.g. stripping whitespace before checking length).
- Parameter.add_validator works seamlessly on Option and Argument parameters including multiple=True CLI invocations.

## Acceptance Criteria

- Existing Click type, argument, and option regression tests pass with zero failures.
- ValidatedParamType aggregates multiple rule diagnostics accurately under collect_all_errors=True and short-circuits under False.
- ValidationRule catches predicate exceptions cleanly when catch_exceptions=True and propagates them when False.
- Parameter.add_validator supports fluent chaining and full CLI invocation via CliRunner.

## Edge Cases & Error Handling

- Passing a non-callable check to ValidationRule raises TypeError.
- Exceptions inside transform convert cleanly into BadParameter via self.fail.
- with_rule returns a new ValidatedParamType without mutating the original instance's rules tuple.

## Relevant Source Modules

- `src/click/types.py`
- `src/click/core.py`
