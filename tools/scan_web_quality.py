#!/usr/bin/env python3
"""Targeted, offline web-quality checks. Not a CVE or general security scanner."""
import ast
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / 'web-preview' / 'backend'


def signature_stats(tree: ast.AST) -> dict[str, int]:
    functions = [n for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))]
    args = [a for f in functions for a in (
        f.args.posonlyargs + f.args.args + f.args.kwonlyargs
        + ([f.args.vararg] if f.args.vararg else [])
        + ([f.args.kwarg] if f.args.kwarg else [])
    ) if a.arg not in {'self', 'cls'}]
    return {'parameters': len(args), 'annotated_parameters': sum(a.annotation is not None for a in args),
            'returns': len(functions), 'annotated_returns': sum(f.returns is not None for f in functions)}


def branch_count(function: ast.AST) -> int:
    """Simple branch count including boolean short-circuit branches (not a vendor score)."""
    return 1 + sum(
        int(isinstance(n, (ast.If, ast.IfExp, ast.For, ast.AsyncFor, ast.While, ast.ExceptHandler)))
        + (len(n.values) - 1 if isinstance(n, ast.BoolOp) else 0)
        + (len(n.ifs) + 1 if isinstance(n, ast.comprehension) else 0)
        for n in ast.walk(function)
    )


def scan() -> dict:
    issues: list[dict] = []
    files = sorted(p for p in ROOT.rglob('*.py') if not set(p.relative_to(ROOT).parts) & {
        'data', 'node_modules', '.venv', 'venv', '.git', 'test-reports', 'logs', '__pycache__'})
    stats = {}
    proxy_complexity = None
    for file in files:
        relative = file.relative_to(ROOT).as_posix()
        source = file.read_text(encoding='utf-8')
        compile(source, relative, 'exec')  # syntax/semantic compilation only; never executed
        tree = ast.parse(source, filename=relative)
        if file.parent == BACKEND:
            stats[relative] = signature_stats(tree)
            for f in ast.walk(tree):
                if isinstance(f, ast.AsyncFunctionDef) and f.name == 'simulation_proxy':
                    proxy_complexity = branch_count(f)
        for n in ast.walk(tree):
            if isinstance(n, ast.Call):
                direct_dynamic = isinstance(n.func, ast.Name) and n.func.id in {'exec', 'eval'}
                builtin_dynamic = (isinstance(n.func, ast.Attribute) and isinstance(n.func.value, ast.Name)
                                   and n.func.value.id == 'builtins' and n.func.attr in {'exec', 'eval'})
                shell = any(k.arg == 'shell' and isinstance(k.value, ast.Constant) and k.value.value is True for k in n.keywords)
                if direct_dynamic or builtin_dynamic or shell:
                    issues.append({'file': relative, 'line': n.lineno, 'rule': 'dynamic-execution' if direct_dynamic or builtin_dynamic else 'shell-true'})
            if isinstance(n, ast.Compare):
                for lhs, op, rhs in zip([n.left, *n.comparators], n.ops, n.comparators):
                    if isinstance(op, (ast.Is, ast.IsNot)) and any(
                        isinstance(x, ast.Constant) and x.value is not None and type(x.value) is not bool
                        for x in (lhs, rhs)
                    ):
                        issues.append({'file': relative, 'line': n.lineno, 'rule': 'identity-comparison-with-literal'})
    complete_types = len(stats) == 2 and all(
        item['parameters'] == item['annotated_parameters'] and item['returns'] == item['annotated_returns']
        for item in stats.values()
    )
    checks = {'targeted_ast_rules': not issues, 'backend_signatures': complete_types,
              'proxy_complexity_at_most_10': proxy_complexity is not None and proxy_complexity <= 10}
    return {'scope': 'AST checks of Python source, not dependency/SAST certification', 'checks': checks, 'python_files': len(files),
            'findings': issues, 'backend_annotations': stats, 'proxy_branch_count': proxy_complexity}


if __name__ == '__main__':
    result = scan()
    print(json.dumps(result, indent=2))
    raise SystemExit(0 if all(result['checks'].values()) else 1)
