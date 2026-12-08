"""Feature tests for HelpFormatter deterministic sorting and empty-section pruning."""

import click


def test_write_dl_sort_rows_deterministic_case_insensitive():
    fmt = click.HelpFormatter(width=80)
    rows = [
        ("--zeta", "Last option"),
        ("--Alpha", "First option"),
        ("--beta", "Middle option"),
    ]
    fmt.write_dl(rows, sort_rows=True)
    out = fmt.getvalue()
    assert out.index("--Alpha") < out.index("--beta") < out.index("--zeta")


def test_write_dl_default_preserves_original_order():
    fmt = click.HelpFormatter(width=80)
    rows = [("--zeta", "Z"), ("--alpha", "A")]
    fmt.write_dl(rows)
    out = fmt.getvalue()
    assert out.index("--zeta") < out.index("--alpha")


def test_write_section_if_nonempty_prunes_empty_and_whitespace_rows():
    fmt = click.HelpFormatter(width=80)
    fmt.write_usage("demo", "[OPTIONS]")
    before = fmt.getvalue()

    wrote_empty = fmt.write_section_if_nonempty("Commands", [])
    assert wrote_empty is False
    assert fmt.getvalue() == before

    wrote_blank = fmt.write_section_if_nonempty("Commands", [("", ""), ("   ", "\t")])
    assert wrote_blank is False
    assert fmt.getvalue() == before


def test_write_section_if_nonempty_renders_sorted_valid_rows_from_generator():
    fmt = click.HelpFormatter(width=80)
    gen = (item for item in [("", "   "), ("--verbose", "Enable logs"), ("--all", "")])
    wrote = fmt.write_section_if_nonempty("Flags", gen, sort_rows=True)
    assert wrote is True
    out = fmt.getvalue()
    assert "Flags:" in out
    assert "--all" in out
    assert "--verbose" in out
    assert out.index("--all") < out.index("--verbose")
