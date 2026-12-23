"""Provider-independent Agent Tool Registry and built-in enterprise tools (0 cost)."""

import ast
import operator
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.context import TenantContext
from app.core.exceptions import BadRequestException
from app.core.security import decrypt_secret
from app.db.models import ActionIntegration, Document, KnowledgeBase
from app.schemas.chat import ChatCitation
from app.schemas.rag import RetrievalQueryDTO
from app.services.agents.python_sandbox import execute_python_sandbox
from app.services.rag.orchestrator import RetrievalService
from app.services.rag.permissions import RetrievalPermissions
from app.services.rag.web_search_service import WebSearchService

_ALLOWED_BINOPS: dict[type[ast.operator], Any] = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}
_ALLOWED_UNARYOPS: dict[type[ast.unaryop], Any] = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}
_ALLOWED_MATH_FUNCS: dict[str, Any] = {
    "abs": abs,
    "min": min,
    "max": max,
    "round": round,
}


def _safe_eval_ast(node: ast.AST) -> int | float:
    if isinstance(node, ast.Expression):
        return _safe_eval_ast(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, int | float):
        if isinstance(node.value, bool):
            raise ValueError("Boolean literals are not supported in arithmetic.")
        return node.value
    if isinstance(node, ast.UnaryOp) and type(node.op) in _ALLOWED_UNARYOPS:
        return _ALLOWED_UNARYOPS[type(node.op)](_safe_eval_ast(node.operand))
    if isinstance(node, ast.BinOp) and type(node.op) in _ALLOWED_BINOPS:
        left = _safe_eval_ast(node.left)
        right = _safe_eval_ast(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > 100:
            raise ValueError("Exponent out of safe bounds.")
        if isinstance(node.op, ast.Div | ast.FloorDiv | ast.Mod) and right == 0:
            raise ValueError("Division by zero.")
        return _ALLOWED_BINOPS[type(node.op)](left, right)
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
        fn = _ALLOWED_MATH_FUNCS.get(node.func.id)
        if fn is None or node.keywords:
            raise ValueError(f"Unsupported function '{node.func.id}'.")
        args = [_safe_eval_ast(arg) for arg in node.args]
        if node.func.id == "round" and len(args) == 2:
            return round(args[0], int(args[1]))
        return fn(*args)
    raise ValueError("Unsupported mathematical expression.")


@dataclass(frozen=True)
class ToolExecutionContext:
    """Strict tenant and KB permission context supplied to every tool execution."""

    db: Session
    tenant: TenantContext
    allowed_knowledge_base_ids: list[UUID] | None = None
    retrieval_service: RetrievalService | None = None


@dataclass(frozen=True)
class ToolExecutionResult:
    """Normalized structured output returned by an agent tool."""

    tool_name: str
    success: bool
    output: str
    data: dict[str, Any] = field(default_factory=dict)
    citations: list[ChatCitation] = field(default_factory=list)


class AgentToolInterface(ABC):
    """Contract for tenant-safe enterprise tools callable by specialized AI agents."""

    name: str
    display_name: str
    description: str
    parameters_schema: dict[str, Any]

    @abstractmethod
    async def execute(
        self, arguments: dict[str, Any], ctx: ToolExecutionContext
    ) -> ToolExecutionResult:
        """Execute the tool strictly within ToolExecutionContext permissions."""


class KnowledgeSearchTool(AgentToolInterface):
    """Searches permitted knowledge bases using hybrid semantic + keyword retrieval."""

    name = "knowledge_search"
    display_name = "Knowledge Search"
    description = (
        "Search the agent's permitted company knowledge bases for facts, policies, or snippets."
    )
    parameters_schema = {
        "type": "object",
        "properties": {
            "query": {"type": "string", "description": "Focused search query"},
            "top_k": {"type": "integer", "minimum": 1, "maximum": 10, "default": 5},
        },
        "required": ["query"],
    }

    async def execute(
        self, arguments: dict[str, Any], ctx: ToolExecutionContext
    ) -> ToolExecutionResult:
        query_text = str(arguments.get("query", "")).strip()
        if not query_text:
            return ToolExecutionResult(
                tool_name=self.name,
                success=False,
                output="Tool argument 'query' must be a non-empty string.",
            )
        if ctx.retrieval_service is None:
            return ToolExecutionResult(
                tool_name=self.name,
                success=False,
                output="Retrieval service is unavailable for knowledge_search.",
            )

        raw_k = arguments.get("top_k", 5)
        top_k = max(1, min(int(raw_k), 10)) if isinstance(raw_k, int | float | str) else 5

        dto = RetrievalQueryDTO(
            organization_id=ctx.tenant.organization_id,
            knowledge_base_ids=list(ctx.allowed_knowledge_base_ids or []),
            query=query_text,
            top_k=top_k,
        )
        permissions = RetrievalPermissions(
            organization_id=ctx.tenant.organization_id,
            allowed_knowledge_base_ids=ctx.allowed_knowledge_base_ids,
        )
        hits = await ctx.retrieval_service.retrieve_with_permissions(
            dto, permissions, mode="hybrid", use_reranker=True
        )
        if not hits:
            return ToolExecutionResult(
                tool_name=self.name,
                success=True,
                output="No matching chunks found in permitted knowledge bases.",
                data={"match_count": 0},
                citations=[],
            )

        lines: list[str] = []
        citations: list[ChatCitation] = []
        for idx, hit in enumerate(hits, start=1):
            snippet = hit.chunk.content.strip()
            if len(snippet) > 350:
                snippet = f"{snippet[:347].rstrip()}..."
            source_label = hit.chunk.metadata.get("source") or str(hit.chunk.document_id)
            lines.append(
                f"[Source {idx} | {source_label} | score={hit.score:.2f}]: {hit.chunk.content}"
            )
            citations.append(
                ChatCitation(
                    document_id=hit.chunk.document_id,
                    knowledge_base_id=hit.chunk.knowledge_base_id,
                    chunk_index=hit.chunk.chunk_index,
                    score=hit.score,
                    snippet=snippet,
                )
            )

        return ToolExecutionResult(
            tool_name=self.name,
            success=True,
            output="\n\n".join(lines),
            data={"match_count": len(hits)},
            citations=citations,
        )


class KnowledgeBaseStatsTool(AgentToolInterface):
    """Lists permitted knowledge bases and document counts for workspace inventory questions."""

    name = "knowledge_base_stats"
    display_name = "Knowledge Base Inventory"
    description = "Inspect permitted knowledge bases and how many documents are indexed in each."
    parameters_schema = {"type": "object", "properties": {}, "required": []}

    async def execute(
        self, arguments: dict[str, Any], ctx: ToolExecutionContext
    ) -> ToolExecutionResult:
        filters = [KnowledgeBase.organization_id == ctx.tenant.organization_id]
        if ctx.allowed_knowledge_base_ids is not None:
            if not ctx.allowed_knowledge_base_ids:
                return ToolExecutionResult(
                    tool_name=self.name,
                    success=True,
                    output="No knowledge bases are currently assigned or permitted.",
                    data={"knowledge_bases": []},
                )
            filters.append(KnowledgeBase.id.in_(ctx.allowed_knowledge_base_ids))

        kbs = list(
            ctx.db.execute(select(KnowledgeBase).where(*filters).order_by(KnowledgeBase.name.asc()))
            .scalars()
            .all()
        )
        if not kbs:
            return ToolExecutionResult(
                tool_name=self.name,
                success=True,
                output="No knowledge bases found.",
                data={"knowledge_bases": []},
            )

        kb_ids = [kb.id for kb in kbs]
        counts_rows = ctx.db.execute(
            select(Document.knowledge_base_id, func.count(Document.id))
            .where(
                Document.organization_id == ctx.tenant.organization_id,
                Document.knowledge_base_id.in_(kb_ids),
            )
            .group_by(Document.knowledge_base_id)
        ).all()
        counts = {kb_id: int(cnt) for kb_id, cnt in counts_rows}

        summary_items = [
            {"id": str(kb.id), "name": kb.name, "document_count": counts.get(kb.id, 0)}
            for kb in kbs
        ]
        formatted = "\n".join(
            f"- {item['name']}: {item['document_count']} document(s)" for item in summary_items
        )
        return ToolExecutionResult(
            tool_name=self.name,
            success=True,
            output=formatted,
            data={"knowledge_bases": summary_items},
        )


class SafeCalculatorTool(AgentToolInterface):
    """Evaluates arithmetic expressions safely without eval() for exact calculations."""

    name = "calculator"
    display_name = "Calculator"
    description = (
        "Compute exact arithmetic (+, -, *, /, **, %, round, min, max, abs) "
        "for stipends, budgets, pro-rated leave, or counts."
    )
    parameters_schema = {
        "type": "object",
        "properties": {
            "expression": {"type": "string", "description": "Math expression, e.g. '20 * 12 / 3'"}
        },
        "required": ["expression"],
    }

    async def execute(
        self, arguments: dict[str, Any], ctx: ToolExecutionContext
    ) -> ToolExecutionResult:
        expr = str(arguments.get("expression", "")).strip()
        if not expr or len(expr) > 200:
            return ToolExecutionResult(
                tool_name=self.name,
                success=False,
                output="Expression must be 1-200 characters.",
            )
        try:
            tree = ast.parse(expr, mode="eval")
            value = _safe_eval_ast(tree)
            rendered = (
                str(int(value))
                if isinstance(value, int) or value.is_integer()
                else f"{value:.6g}"
            )
            return ToolExecutionResult(
                tool_name=self.name,
                success=True,
                output=f"{expr} = {rendered}",
                data={"expression": expr, "result": value},
            )
        except (SyntaxError, ValueError, TypeError) as exc:
            return ToolExecutionResult(
                tool_name=self.name,
                success=False,
                output=f"Invalid math expression: {exc}",
            )


class CurrentDateTimeTool(AgentToolInterface):
    """Provides current UTC timestamp and weekday for SLA or date-sensitive questions."""

    name = "current_datetime"
    display_name = "Current Date & Time"
    description = "Return the current UTC date, time, and weekday."
    parameters_schema = {"type": "object", "properties": {}, "required": []}

    async def execute(
        self, arguments: dict[str, Any], ctx: ToolExecutionContext
    ) -> ToolExecutionResult:
        now = datetime.now(UTC)
        formatted = f"{now.strftime('%Y-%m-%d %H:%M:%S')} UTC ({now.strftime('%A')})"
        return ToolExecutionResult(
            tool_name=self.name,
            success=True,
            output=formatted,
            data={"iso": now.isoformat(), "weekday": now.strftime("%A")},
        )


class PythonSandboxTool(AgentToolInterface):
    """Runs AST-checked Python computations in a constrained temporary subprocess."""

    name = "python_sandbox"
    display_name = "Python Code Sandbox"
    description = (
        "Execute Python scripts safely (no network/filesystem escape) for data analysis, "
        "aggregations, JSON parsing, math verification, and formatting."
    )
    parameters_schema = {
        "type": "object",
        "properties": {
            "code": {
                "type": "string",
                "description": "Self-contained Python 3 script printing outputs to stdout.",
            }
        },
        "required": ["code"],
    }

    async def execute(
        self, arguments: dict[str, Any], ctx: ToolExecutionContext
    ) -> ToolExecutionResult:
        code = str(arguments.get("code", "")).strip()
        res = execute_python_sandbox(code)
        parts: list[str] = []
        if res.stdout:
            parts.append(res.stdout)
        if res.stderr:
            parts.append(f"[stderr]\n{res.stderr}")
        if not parts:
            parts.append(
                f"Completed cleanly in {res.duration_ms}ms with no stdout."
                if res.success
                else f"Exited with code {res.exit_code}"
            )
        return ToolExecutionResult(
            tool_name=self.name,
            success=res.success,
            output="\n".join(parts),
            data={
                "code": code,
                "stdout": res.stdout,
                "stderr": res.stderr,
                "exit_code": res.exit_code,
                "duration_ms": res.duration_ms,
                "blocked_reason": res.blocked_reason,
            },
        )


class WebSearchTool(AgentToolInterface):
    """Search the public web via DuckDuckGo or configured workspace search provider."""

    name = "web_search"
    display_name = "Web Search"
    description = (
        "Search live public web pages for current events, documentation, or external facts."
    )
    parameters_schema = {
        "type": "object",
        "properties": {
            "query": {"type": "string", "description": "Web search query text."},
            "max_results": {"type": "integer", "default": 5},
        },
        "required": ["query"],
    }

    async def execute(
        self, arguments: dict[str, Any], ctx: ToolExecutionContext
    ) -> ToolExecutionResult:
        query_text = str(arguments.get("query", "")).strip()
        if not query_text:
            return ToolExecutionResult(
                tool_name=self.name, success=False, output="Empty search query."
            )
        max_results = max(1, min(int(arguments.get("max_results", 5) or 5), 8))
        svc = WebSearchService(ctx.db)
        hits = await svc.search(
            organization_id=ctx.tenant.organization_id,
            query=query_text,
            max_results=max_results,
        )
        if not hits:
            return ToolExecutionResult(
                tool_name=self.name,
                success=True,
                output="No live web search results matched the query.",
                citations=[],
            )
        context_text, citations = svc.to_context_and_citations(
            organization_id=ctx.tenant.organization_id,
            hits=hits,
        )
        return ToolExecutionResult(
            tool_name=self.name,
            success=True,
            output=context_text,
            citations=citations,
            data={"count": len(hits)},
        )


class DynamicIntegrationTool(AgentToolInterface):
    """Callable REST/MCP integration wrapper generated from an ActionIntegration record."""

    def __init__(self, row: ActionIntegration) -> None:
        slug = "".join(ch if ch.isalnum() else "_" for ch in row.name.lower()).strip("_")
        self.name = f"integration_{slug or str(row.id)[:8]}"
        self.display_name = row.name
        ops = [
            f"{t.get('method', 'GET')} {t.get('path', '')} ({t.get('name', '')})"
            for t in (row.discovered_tools_json or [])[:6]
            if isinstance(t, dict)
        ]
        ops_note = f" Available operations: {'; '.join(ops)}." if ops else ""
        self.description = (row.description or f"Invoke {row.name} ({row.kind}).") + ops_note
        self.parameters_schema = {
            "type": "object",
            "properties": {
                "method": {"type": "string", "default": "GET"},
                "path": {"type": "string", "default": "/"},
                "params": {"type": "object"},
                "body": {"type": "object"},
            },
        }
        self._endpoint_url = row.endpoint_url.rstrip("/")
        self._auth_type = row.auth_type
        self._auth_header_name = row.auth_header_name
        self._encrypted_secret = row.credentials_encrypted

    async def execute(
        self, arguments: dict[str, Any], ctx: ToolExecutionContext
    ) -> ToolExecutionResult:
        import httpx

        method = str(arguments.get("method", "GET")).upper()
        if method not in {"GET", "POST", "PUT", "PATCH", "DELETE"}:
            method = "GET"
        sub_path = str(arguments.get("path", "")).strip()
        target_url = (
            f"{self._endpoint_url}/{sub_path.lstrip('/')}" if sub_path else self._endpoint_url
        )
        headers: dict[str, str] = {"Accept": "application/json"}
        secret = decrypt_secret(self._encrypted_secret)
        if secret:
            if self._auth_type == "bearer":
                headers["Authorization"] = f"Bearer {secret}"
            elif self._auth_type == "api_key_header":
                headers[(self._auth_header_name or "X-API-Key").strip()] = secret
        try:
            raw_params = arguments.get("params")
            raw_body = arguments.get("body")
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.request(
                    method,
                    target_url,
                    headers=headers,
                    params=raw_params if isinstance(raw_params, dict) else None,
                    json=raw_body if isinstance(raw_body, dict) else None,
                )
            text = resp.text[:3500]
            return ToolExecutionResult(
                tool_name=self.name,
                success=resp.status_code < 400,
                output=f"HTTP {resp.status_code} from {self.display_name}:\n{text}",
                data={"status_code": resp.status_code, "url": target_url},
            )
        except Exception as exc:
            return ToolExecutionResult(
                tool_name=self.name,
                success=False,
                output=f"Failed calling {self.display_name}: {exc}",
            )


class AgentToolRegistry:
    """Registry managing built-in and custom agent tools."""

    def __init__(self) -> None:
        self._tools: dict[str, AgentToolInterface] = {}

    def register(self, tool: AgentToolInterface) -> None:
        self._tools[tool.name] = tool

    def list_tools(self) -> list[AgentToolInterface]:
        return [self._tools[name] for name in sorted(self._tools.keys())]

    def get(self, name: str) -> AgentToolInterface:
        if name not in self._tools:
            available = ", ".join(sorted(self._tools.keys()))
            raise BadRequestException(f"Unsupported tool '{name}'. Available: {available}.")
        return self._tools[name]

    def validate_tool_names(self, tool_names: list[str]) -> list[str]:
        unique: list[str] = []
        seen: set[str] = set()
        for name in tool_names:
            clean = str(name).strip()
            if not clean:
                continue
            self.get(clean)
            if clean not in seen:
                seen.add(clean)
                unique.append(clean)
        return unique


def build_default_agent_tool_registry() -> AgentToolRegistry:
    """Create the default registry of free, tenant-safe built-in enterprise tools."""
    registry = AgentToolRegistry()
    registry.register(KnowledgeSearchTool())
    registry.register(KnowledgeBaseStatsTool())
    registry.register(SafeCalculatorTool())
    registry.register(CurrentDateTimeTool())
    registry.register(PythonSandboxTool())
    registry.register(WebSearchTool())
    return registry
