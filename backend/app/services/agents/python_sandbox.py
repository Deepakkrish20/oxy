"""Isolated local Python execution sandbox with AST guardrails and bounded resources."""

import ast
import os
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass, field
from pathlib import Path

_BLOCKED_IMPORTS = frozenset(
    {
        "subprocess",
        "socket",
        "http",
        "urllib",
        "requests",
        "httpx",
        "aiohttp",
        "ctypes",
        "multiprocessing",
        "threading",
        "signal",
        "shutil",
        "pathlib",
        "importlib",
        "builtins",
        "sysconfig",
        "pty",
        "fcntl",
        "winreg",
    }
)

_BLOCKED_CALLS = frozenset(
    {
        "eval",
        "exec",
        "compile",
        "__import__",
        "open",
        "input",
        "breakpoint",
        "globals",
        "locals",
        "vars",
        "getattr",
        "setattr",
        "delattr",
    }
)

MAX_CODE_CHARS = 8000
DEFAULT_TIMEOUT_SECONDS = 5.0
MAX_OUTPUT_CHARS = 12000


@dataclass(frozen=True)
class SandboxExecutionResult:
    """Result captured from executing Python code inside the constrained sandbox."""

    success: bool
    exit_code: int
    stdout: str
    stderr: str
    duration_ms: int
    generated_files: list[str] = field(default_factory=list)
    blocked_reason: str | None = None


def validate_python_sandbox_ast(code: str) -> str | None:
    """Reject network/process/reflection primitives statically before execution."""
    cleaned = code.strip()
    if not cleaned:
        return "Python snippet cannot be empty."
    if len(cleaned) > MAX_CODE_CHARS:
        return f"Code exceeds maximum length of {MAX_CODE_CHARS} characters."

    try:
        tree = ast.parse(cleaned, mode="exec")
    except SyntaxError as exc:
        return f"SyntaxError at line {exc.lineno}: {exc.msg}"

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".")[0]
                if root in _BLOCKED_IMPORTS:
                    return f"Import '{root}' is blocked in sandboxed execution."
        elif isinstance(node, ast.ImportFrom):
            root = (node.module or "").split(".")[0]
            if root in _BLOCKED_IMPORTS:
                return f"Import from '{root}' is blocked in sandboxed execution."
        elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            if node.func.id in _BLOCKED_CALLS:
                return f"Built-in call '{node.func.id}()' is blocked in sandboxed execution."
        elif isinstance(node, ast.Attribute):
            if node.attr in {"system", "popen", "spawn", "fork", "kill", "getenv", "environ"}:
                return f"Attribute access '.{node.attr}' is blocked in sandboxed execution."
            if node.attr.startswith("__") and node.attr.endswith("__"):
                if node.attr not in {"__name__", "__main__"}:
                    return f"Dunder attribute '{node.attr}' is blocked in sandboxed execution."
    return None


def execute_python_sandbox(
    code: str,
    timeout_seconds: float = DEFAULT_TIMEOUT_SECONDS,
) -> SandboxExecutionResult:
    """Run validated Python code inside an isolated temporary directory subprocess."""
    started = time.perf_counter()
    blocked_reason = validate_python_sandbox_ast(code)
    if blocked_reason:
        return SandboxExecutionResult(
            success=False,
            exit_code=-1,
            stdout="",
            stderr=blocked_reason,
            duration_ms=int((time.perf_counter() - started) * 1000),
            blocked_reason=blocked_reason,
        )

    bounded_timeout = max(0.5, min(15.0, float(timeout_seconds)))
    safe_env = {
        "PYTHONNOUSERSITE": "1",
        "PYTHONDONTWRITEBYTECODE": "1",
        "PYTHONIOENCODING": "utf-8",
        "PATH": os.environ.get("PATH", ""),
        "SYSTEMROOT": os.environ.get("SYSTEMROOT", ""),
        "TEMP": os.environ.get("TEMP", ""),
    }

    with tempfile.TemporaryDirectory(prefix="cube_sandbox_") as tmp_dir:
        script_path = Path(tmp_dir) / "run_snippet.py"
        script_path.write_text(code, encoding="utf-8")

        try:
            completed = subprocess.run(
                [sys.executable, "-I", "-S", str(script_path)],
                cwd=tmp_dir,
                env=safe_env,
                capture_output=True,
                text=True,
                timeout=bounded_timeout,
                check=False,
            )
            stdout = (completed.stdout or "")[:MAX_OUTPUT_CHARS].strip()
            stderr = (completed.stderr or "")[:MAX_OUTPUT_CHARS].strip()
            generated = [
                p.name
                for p in Path(tmp_dir).iterdir()
                if p.is_file() and p.name != "run_snippet.py"
            ]
            return SandboxExecutionResult(
                success=completed.returncode == 0,
                exit_code=int(completed.returncode),
                stdout=stdout,
                stderr=stderr,
                duration_ms=int((time.perf_counter() - started) * 1000),
                generated_files=generated,
            )
        except subprocess.TimeoutExpired:
            return SandboxExecutionResult(
                success=False,
                exit_code=124,
                stdout="",
                stderr=f"Execution timed out after {bounded_timeout:.1f}s.",
                duration_ms=int((time.perf_counter() - started) * 1000),
            )
        except OSError as exc:
            return SandboxExecutionResult(
                success=False,
                exit_code=1,
                stdout="",
                stderr=f"Sandbox process failed to start: {exc}",
                duration_ms=int((time.perf_counter() - started) * 1000),
            )
