"""Provider-independent multi-step tool-calling loop for specialized AI agents."""

import json
import re
from dataclasses import dataclass, field
from typing import Any

from app.schemas.chat import ChatCitation
from app.services.agents.tools import (
    AgentToolRegistry,
    ToolExecutionContext,
    ToolExecutionResult,
    build_default_agent_tool_registry,
)
from app.services.llm.base import ChatMessage
from app.services.llm.gateway import LLMGateway

_TOOL_TAG_RE = re.compile(r"<tool_call>\s*(\{.*?\})\s*</tool_call>", re.DOTALL)
_CODE_JSON_RE = re.compile(r"```(?:json)?\s*(\{.*?\})\s*```", re.DOTALL)


@dataclass(frozen=True)
class ToolTraceRecord:
    """Compact trace of a single tool invocation returned inside message metadata."""

    tool: str
    arguments: dict[str, Any]
    success: bool
    summary: str


@dataclass(frozen=True)
class AgentToolExecutionResult:
    """Final synthesized assistant reply paired with citations and tool invocation traces."""

    content: str
    citations: list[ChatCitation] = field(default_factory=list)
    grounded: bool = False
    tool_calls: list[ToolTraceRecord] = field(default_factory=list)
    provider: str = "configured"
    model: str = "default"
    usage: dict[str, int] = field(default_factory=dict)


def parse_tool_call(text: str) -> tuple[str, dict[str, Any]] | None:
    """Extract a structured tool call if the LLM emitted <tool_call>{...}</tool_call>."""
    candidate_json: str | None = None
    tag_match = _TOOL_TAG_RE.search(text)
    if tag_match:
        candidate_json = tag_match.group(1)
    else:
        stripped = text.strip()
        if stripped.startswith("{") and stripped.endswith("}"):
            candidate_json = stripped
        else:
            fence_match = _CODE_JSON_RE.search(stripped)
            if fence_match:
                candidate_json = fence_match.group(1)

    if not candidate_json:
        return None

    try:
        parsed = json.loads(candidate_json)
    except json.JSONDecodeError:
        return None

    if not isinstance(parsed, dict):
        return None
    tool_name = parsed.get("tool")
    args = parsed.get("arguments", {})
    if not isinstance(tool_name, str) or not tool_name.strip():
        return None
    if not isinstance(args, dict):
        args = {}
    return tool_name.strip(), args


class AgentToolExecutor:
    """Coordinates bounded LLM tool calling strictly scoped to agent-enabled tools."""

    def __init__(
        self,
        llm_gateway: LLMGateway,
        tool_registry: AgentToolRegistry | None = None,
        max_iterations: int = 3,
    ) -> None:
        self._llm = llm_gateway
        self._registry = tool_registry or build_default_agent_tool_registry()
        self._max_iterations = max_iterations

    def _build_system_prompt(
        self,
        custom_system_prompt: str,
        enabled_tool_names: list[str],
        baseline_context: str = "",
    ) -> str:
        tool_specs = []
        for name in enabled_tool_names:
            tool = self._registry.get(name)
            schema_str = json.dumps(tool.parameters_schema)
            tool_specs.append(
                f"- {tool.name}: {tool.description} | parameters={schema_str}"
            )

        tools_block = "\n".join(tool_specs)
        instructions = (
            f"{custom_system_prompt.strip()}\n\n"
            f"You have access to the following authorized tools:\n{tools_block}\n\n"
            "Instructions:\n"
            "1. To invoke a tool, respond ONLY with:\n"
            '   <tool_call>{"tool": "<tool_name>", "arguments": {...}}</tool_call>\n'
            "2. Once you have the information needed, write the final clear answer directly "
            "(without any <tool_call> tag). Cite [Source N] when using retrieved sources and "
            "never invent facts or citations."
        )
        if baseline_context:
            instructions += f"\n\nInitial Retrieved Context:\n{baseline_context}"
        return instructions

    async def execute(
        self,
        *,
        user_message: str,
        custom_system_prompt: str,
        enabled_tools: list[str],
        ctx: ToolExecutionContext,
        history: list[ChatMessage] | None = None,
        baseline_context: str = "",
        baseline_citations: list[ChatCitation] | None = None,
        provider_name: str | None = None,
        model: str | None = None,
    ) -> AgentToolExecutionResult:
        """Run up to max_iterations of structured tool calls, then return final reply."""
        system_msg = ChatMessage(
            role="system",
            content=self._build_system_prompt(
                custom_system_prompt, enabled_tools, baseline_context=baseline_context
            ),
        )
        messages: list[ChatMessage] = [
            system_msg,
            *(history or []),
            ChatMessage(role="user", content=user_message),
        ]

        allowed_set = set(enabled_tools)
        traces: list[ToolTraceRecord] = []
        collected_citations: list[ChatCitation] = list(baseline_citations or [])
        seen_cite_keys = {(str(c.document_id), c.chunk_index) for c in collected_citations}

        last_response = await self._llm.complete(
            messages=messages,
            provider_name=provider_name,
            model=model,
        )

        for _ in range(self._max_iterations):
            parsed = parse_tool_call(last_response.content)
            if parsed is None:
                break

            tool_name, arguments = parsed
            if tool_name not in allowed_set:
                result = ToolExecutionResult(
                    tool_name=tool_name,
                    success=False,
                    output=f"Tool '{tool_name}' is not enabled for this agent.",
                )
            else:
                tool = self._registry.get(tool_name)
                result = await tool.execute(arguments, ctx)

            summary = result.output[:180].strip()
            traces.append(
                ToolTraceRecord(
                    tool=tool_name,
                    arguments=arguments,
                    success=result.success,
                    summary=summary,
                )
            )
            for cite in result.citations:
                key = (str(cite.document_id), cite.chunk_index)
                if key not in seen_cite_keys:
                    seen_cite_keys.add(key)
                    collected_citations.append(cite)

            messages.append(ChatMessage(role="assistant", content=last_response.content))
            messages.append(
                ChatMessage(
                    role="user",
                    content=(
                        f"Tool `{tool_name}` output (success={result.success}):\n"
                        f"{result.output}\n\n"
                        "Now provide your final answer to the user, or call another tool if needed."
                    ),
                )
            )
            last_response = await self._llm.complete(
                messages=messages,
                provider_name=provider_name,
                model=model,
            )

        # Clean up if LLM still returned a bare <tool_call> tag on the final iteration
        final_text = _TOOL_TAG_RE.sub("", last_response.content).strip() or last_response.content
        return AgentToolExecutionResult(
            content=final_text,
            citations=collected_citations,
            grounded=len(collected_citations) > 0,
            tool_calls=traces,
            provider=last_response.provider,
            model=last_response.model,
            usage=last_response.usage,
        )
