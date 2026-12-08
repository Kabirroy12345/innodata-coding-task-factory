"""Feature tests for ValidationRule, ValidatedParamType, and Parameter.add_validator."""

import pytest

import click
from click.testing import CliRunner


def test_composite_param_type_collects_all_errors_and_fail_fast():
    from click.types import ValidatedParamType, ValidationRule

    r1 = ValidationRule(lambda s: len(s) >= 6, "too short ({value})", name="min_len")
    r2 = ValidationRule(lambda s: any(c.isdigit() for c in s), "must contain digit", name="has_digit")
    r3 = ValidationRule(lambda s: s.islower(), "must be lowercase", name="lower")

    agg_type = ValidatedParamType(str, [r1, r2, r3], collect_all_errors=True)
    with pytest.raises(click.BadParameter) as exc_agg:
        agg_type.convert("ABC", None, None)
    msg = str(exc_agg.value)
    assert "too short (ABC)" in msg
    assert "must contain digit" in msg
    assert "must be lowercase" in msg

    fast_type = ValidatedParamType(str, [r1, r2, r3], collect_all_errors=False)
    with pytest.raises(click.BadParameter) as exc_fast:
        fast_type.convert("ABC", None, None)
    fast_msg = str(exc_fast.value)
    assert "too short (ABC)" in fast_msg
    assert "must contain digit" not in fast_msg


def test_composite_transform_and_immutable_with_rule():
    from click.types import ValidatedParamType, ValidationRule

    base = ValidatedParamType(
        str,
        [ValidationRule(lambda s: len(s) >= 4, "min 4 chars", name="len")],
        transform=lambda s: s.strip().lower(),
    )
    extended = base.with_rule(lambda s: s.startswith("v"), "must start with v", name="prefix")
    assert len(base.rules) == 1
    assert len(extended.rules) == 2
    assert base.convert("  TEST  ", None, None) == "test"
    assert extended.convert("  V1.2  ", None, None) == "v1.2"
    with pytest.raises(click.BadParameter):
        extended.convert("  bad  ", None, None)


def test_validation_rule_exception_handling_and_invalid_callable():
    from click.types import ValidationRule

    with pytest.raises(TypeError):
        ValidationRule("not_callable")  # type: ignore[arg-type]

    def boom(val):
        raise ZeroDivisionError("div by zero")

    safe_rule = ValidationRule(boom, name="safe", catch_exceptions=True)
    assert "safe: div by zero" in (safe_rule.validate(1) or "")

    strict_rule = ValidationRule(boom, name="strict", catch_exceptions=False)
    with pytest.raises(ZeroDivisionError):
        strict_rule.validate(1)


def test_composite_to_info_dict_and_transform_failure():
    from click.types import ValidatedParamType, ValidationRule

    t = ValidatedParamType(
        int,
        [ValidationRule(lambda n: n > 0, "positive", name="pos")],
        transform=lambda n: 100 // n,
    )
    info = t.to_info_dict()
    assert info["rule_count"] == 1
    assert info["rule_names"] == ["pos"]
    assert info["collect_all_errors"] is True
    assert info["base_type"]["name"] == "integer"

    with pytest.raises(click.BadParameter, match="Transform failed"):
        t.convert("0", None, None)


def test_parameter_add_validator_cli_integration_and_multiple():
    @click.command()
    @click.option("--port", type=int, multiple=True)
    def serve(port):
        click.echo(",".join(str(p) for p in port))

    port_param = serve.params[0]
    chained = port_param.add_validator(
        lambda p: 1024 <= p <= 65535,
        "port {value} out of range",
        name="port_range",
    ).add_validator(
        lambda p: p % 2 == 0,
        "port {value} must be even",
        name="even_port",
    )
    assert chained is port_param

    runner = CliRunner()
    ok = runner.invoke(serve, ["--port", "8080", "--port", "9000"])
    assert ok.exit_code == 0
    assert ok.output.strip() == "8080,9000"

    bad = runner.invoke(serve, ["--port", "81"])
    assert bad.exit_code != 0
    assert "port 81 out of range" in bad.output
    assert "port 81 must be even" in bad.output
