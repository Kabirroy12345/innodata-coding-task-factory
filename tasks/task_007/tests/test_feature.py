"""Feature tests for shell completion deduplication, priority sorting, and bounding."""

import pytest

import click
from click.shell_completion import CompletionItem, ShellComplete


def test_normalize_deduplicates_and_backfills_help():
    from click.shell_completion import normalize_completions

    items = [
        CompletionItem("deploy"),
        CompletionItem("deploy", help="Deploy to cluster"),
        CompletionItem("destroy", help="Tear down"),
        CompletionItem("deploy", type="dir", help="Deploy folder"),
    ]
    res = normalize_completions(items)
    assert [(i.value, i.type, i.help) for i in res] == [
        ("deploy", "plain", "Deploy to cluster"),
        ("destroy", "plain", "Tear down"),
        ("deploy", "dir", "Deploy folder"),
    ]


def test_normalize_case_insensitive_deduplication():
    from click.shell_completion import normalize_completions

    items = [
        CompletionItem("Build", help="Build artifact"),
        CompletionItem("build", help="Duplicate lowercase"),
        CompletionItem("test"),
    ]
    res = normalize_completions(items, case_sensitive=False)
    assert [i.value for i in res] == ["Build", "test"]
    assert res[0].help == "Build artifact"


def test_normalize_priority_sorting_and_non_numeric_fallback():
    from click.shell_completion import normalize_completions

    items = [
        CompletionItem("zeta", priority=1),
        CompletionItem("alpha", priority=5),
        CompletionItem("beta", priority=5),
        CompletionItem("gamma", priority="invalid"),
        CompletionItem("delta"),
    ]
    res = normalize_completions(items, sort_by_priority=True)
    assert [i.value for i in res] == ["alpha", "beta", "zeta", "delta", "gamma"]


def test_normalize_max_items_bounding_and_validation():
    from click.shell_completion import normalize_completions

    items = [CompletionItem("a"), CompletionItem("b"), CompletionItem("c")]
    assert [i.value for i in normalize_completions(items, max_items=2)] == ["a", "b"]
    assert normalize_completions(items, max_items=0) == []
    with pytest.raises(ValueError):
        normalize_completions(items, max_items=-1)


def test_shell_complete_get_filtered_completions():
    def custom_complete(ctx, param, incomplete):
        return [
            CompletionItem("prod", priority=1),
            CompletionItem("prod", help="Production env"),
            CompletionItem("staging", priority=10, help="Staging env"),
            CompletionItem("dev", priority=5, help="Dev env"),
        ]

    @click.command()
    @click.option("--env", shell_complete=custom_complete)
    def cli(env):
        pass

    comp = ShellComplete(cli, {}, "cli", "_CLI_COMPLETE")
    res = comp.get_filtered_completions(["--env"], "", sort_by_priority=True, max_items=2)
    assert [i.value for i in res] == ["staging", "dev"]
    all_res = comp.get_filtered_completions(["--env"], "", sort_by_priority=True)
    assert [i.value for i in all_res] == ["staging", "dev", "prod"]
    assert all_res[2].help == "Production env"
