"""Accounting and persistence must remain usable without the HTTP layer."""

import ast
from pathlib import Path

ROOT = Path(__file__).parent
HTTP_MODULES = {
    "api",
    "views",
    "urls",
    "serializers",
    "filters",
    "warehouse",
    "common",
    "auth",
    "people",
}
CORE = {
    "models",
    "services",
    "rules",
    "posting",
    "fifo",
    "queries",
    "ledger",
    "reports",
    "expenses",
}


def test_core_does_not_import_http():
    violations = []
    for app in ("access", "catalog", "finance", "inventory", "integrations"):
        for path in (ROOT / app).glob("*.py"):
            if path.stem not in CORE:
                continue
            for node in ast.walk(ast.parse(path.read_text())):
                if isinstance(node, ast.Import):
                    names = [item.name for item in node.names]
                elif isinstance(node, ast.ImportFrom):
                    prefix = app if node.level else ""
                    module = ".".join(filter(None, (prefix, node.module)))
                    names = [f"{module}.{item.name}" for item in node.names]
                else:
                    continue
                for name in names:
                    package, _, subpath = name.partition(".")
                    module = subpath.split(".")[0]
                    if package in {
                        "rest_framework",
                        "drf_spectacular",
                        "django_filters",
                    } or (
                        (ROOT / package / "__init__.py").exists()
                        and (module in HTTP_MODULES or module.endswith("_serializers"))
                    ):
                        violations.append(
                            f"{path.relative_to(ROOT)}:{node.lineno} imports {name}"
                        )
    assert not violations, violations
