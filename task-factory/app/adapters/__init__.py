"""Pluggable repository language/test adapters for multi-repository task generation."""

from app.adapters.repo_adapters import (
    CppCMakeAdapter,
    PythonPytestAdapter,
    RepoAdapter,
    TypeScriptVitestAdapter,
    detect_adapter,
    list_adapters,
)

__all__ = [
    "RepoAdapter",
    "PythonPytestAdapter",
    "TypeScriptVitestAdapter",
    "CppCMakeAdapter",
    "detect_adapter",
    "list_adapters",
]
