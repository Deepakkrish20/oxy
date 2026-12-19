"""Multi-stage Deep Research Subagent Orchestrator (Plan -> Parallel Research -> Synthesis)."""

import asyncio
import re
import time
from collections.abc import Awaitable, Callable
from uuid import UUID

from app.schemas.rag import RetrievalQueryDTO, RetrievedChunkDTO
from app.schemas.research import DeepResearchReportResponse, ResearchSubagentFinding
from app.services.llm.base import ChatMessage
from app.services.llm.gateway import LLMGateway
from app.services.rag.context import ContextBuilder
from app.services.rag.interfaces import RetrievalServiceInterface
from app.services.rag.orchestrator import EMPTY_RETRIEVAL_MESSAGE
from app.services.rag.permissions import RetrievalPermissions

StepCallback = Callable[[dict[str, object]], Awaitable[None]]

_BULLET_LINE_RE = re.compile(r"^\s*(?:[-*]|\d+[.)])\s+(.+)$")


class DeepResearchOrchestrator:
    """Decomposes complex queries into sub-research tasks and synthesizes grounded reports."""

    def __init__(
        self,
        retrieval_service: RetrievalServiceInterface,
        llm_gateway: LLMGateway,
        context_builder: ContextBuilder | None = None,
    ) -> None:
        self._retrieval = retrieval_service
        self._llm = llm_gateway
        self._context = context_builder or ContextBuilder(max_chunks=12, max_context_chars=12000)

    @staticmethod
    def _fallback_plan_tasks(query: str, max_tasks: int) -> list[str]:
        cleaned = " ".join(query.split()).strip()
        split_re = r"\b(?:and|vs\.?|versus|compare|plus|with)\b|[?;]"
        clauses = [
            c.strip(" .?!;:")
            for c in re.split(split_re, cleaned, flags=re.I)
            if len(c.strip()) >= 8
        ]
        tasks: list[str] = []
        if len(clauses) >= 2:
            for cl in clauses[:max_tasks]:
                tasks.append(f"Investigate details and supporting evidence for: {cl}")
        else:
            tasks.append(f"Core definitions, scope, and facts regarding: {cleaned}")
            if max_tasks >= 2:
                tasks.append(
                    f"Policies, metrics, technical constraints, or exceptions for: {cleaned}"
                )
            if max_tasks >= 3:
                tasks.append(f"Risks, timelines, and actionable recommendations on: {cleaned}")
        return tasks[:max_tasks]

    async def _build_research_plan(
        self,
        *,
        query: str,
        max_subagents: int,
        provider: str | None,
        model: str | None,
    ) -> tuple[list[str], str]:
        try:
            plan_resp = await self._llm.complete(
                messages=[
                    ChatMessage(
                        role="system",
                        content=(
                            "You are a research planner. Break the user's question into concise, "
                            f"non-overlapping investigation tasks (up to {max_subagents} lines). "
                            "Output ONLY a numbered list with 1 line per research sub-question."
                        ),
                    ),
                    ChatMessage(role="user", content=query),
                ],
                provider_name=provider,
                model=model,
                temperature=0.1,
                max_tokens=320,
            )
            parsed: list[str] = []
            for raw_line in plan_resp.content.splitlines():
                m = _BULLET_LINE_RE.match(raw_line)
                candidate = (m.group(1) if m else raw_line).strip()
                if len(candidate) >= 10:
                    parsed.append(candidate[:220])
                if len(parsed) >= max_subagents:
                    break
            if parsed:
                md = "\n".join(f"{idx + 1}. {task}" for idx, task in enumerate(parsed))
                return parsed, md
        except Exception:
            pass

        tasks = self._fallback_plan_tasks(query, max_subagents)
        md = "\n".join(f"{idx + 1}. {task}" for idx, task in enumerate(tasks))
        return tasks, md

    async def _run_subagent(
        self,
        *,
        index: int,
        task: str,
        organization_id: UUID,
        knowledge_base_ids: list[UUID],
        permissions: RetrievalPermissions,
        min_score: float | None,
        provider: str | None,
        model: str | None,
    ) -> tuple[ResearchSubagentFinding, list[RetrievedChunkDTO]]:
        started = time.perf_counter()
        sub_query = RetrievalQueryDTO(
            organization_id=organization_id,
            knowledge_base_ids=knowledge_base_ids,
            query=task,
            top_k=5,
            min_score=min_score,
        )
        try:
            hits = await self._retrieval.retrieve_with_permissions(
                sub_query,
                permissions,
                mode="hybrid",
                use_reranker=True,
            )
        except Exception as exc:
            return (
                ResearchSubagentFinding(
                    id=f"researcher_{index}",
                    task=task,
                    status="failed",
                    summary=f"Research subagent encountered an error: {type(exc).__name__}",
                    chunks_retrieved=0,
                    duration_ms=int((time.perf_counter() - started) * 1000),
                ),
                [],
            )

        if not hits:
            return (
                ResearchSubagentFinding(
                    id=f"researcher_{index}",
                    task=task,
                    status="empty",
                    summary=(
                        "No matching passages found in permitted knowledge bases for this track."
                    ),
                    chunks_retrieved=0,
                    duration_ms=int((time.perf_counter() - started) * 1000),
                ),
                [],
            )

        built = self._context.build(hits)
        summary_text = hits[0].chunk.content[:380]
        try:
            sub_reply = await self._llm.complete(
                messages=[
                    ChatMessage(
                        role="system",
                        content=(
                            "Summarize findings for the assigned sub-question strictly "
                            "from the provided source snippets. Be concise (3-5 sentences) and "
                            "preserve exact figures, dates, and [Source N] attributions."
                        ),
                    ),
                    ChatMessage(
                        role="user",
                        content=f"Sub-question: {task}\n\nRetrieved Context:\n{built.context_text}",
                    ),
                ],
                provider_name=provider,
                model=model,
                temperature=0.15,
                max_tokens=450,
            )
            if sub_reply.content.strip():
                summary_text = sub_reply.content.strip()
        except Exception:
            pass

        finding = ResearchSubagentFinding(
            id=f"researcher_{index}",
            task=task,
            status="completed",
            summary=summary_text,
            chunks_retrieved=len(hits),
            duration_ms=int((time.perf_counter() - started) * 1000),
            citations=built.citations,
        )
        return finding, hits

    async def execute(
        self,
        *,
        query: str,
        organization_id: UUID,
        knowledge_base_ids: list[UUID],
        permissions: RetrievalPermissions,
        min_score: float | None = None,
        max_subagents: int = 3,
        provider: str | None = None,
        model: str | None = None,
        allow_general_fallback: bool = False,
        custom_system_prompt: str | None = None,
        history: list[ChatMessage] | None = None,
        temperature: float = 0.2,
        on_step: StepCallback | None = None,
    ) -> DeepResearchReportResponse:
        """Run Plan -> Parallel Subagents -> Grounded Report Synthesis."""
        started = time.perf_counter()

        if on_step:
            await on_step(
                {
                    "id": "research_plan",
                    "kind": "research_plan",
                    "label": "Generating deep research plan",
                    "status": "running",
                    "detail": "Decomposing question into focused sub-investigations...",
                }
            )

        plan_tasks, plan_md = await self._build_research_plan(
            query=query,
            max_subagents=max_subagents,
            provider=provider,
            model=model,
        )

        if on_step:
            await on_step(
                {
                    "id": "research_plan",
                    "kind": "research_plan",
                    "label": f"Research plan ready ({len(plan_tasks)} parallel tracks)",
                    "status": "completed",
                    "detail": plan_tasks[0] if plan_tasks else "",
                    "plan_markdown": plan_md,
                }
            )
            for idx, t_desc in enumerate(plan_tasks, start=1):
                await on_step(
                    {
                        "id": f"researcher_{idx}",
                        "kind": "research_agent",
                        "label": f"Researcher #{idx}: {t_desc[:68]}",
                        "status": "running",
                        "detail": "Searching hybrid index & extracting evidence...",
                    }
                )

        coros = [
            self._run_subagent(
                index=idx,
                task=task_text,
                organization_id=organization_id,
                knowledge_base_ids=knowledge_base_ids,
                permissions=permissions,
                min_score=min_score,
                provider=provider,
                model=model,
            )
            for idx, task_text in enumerate(plan_tasks, start=1)
        ]
        results = await asyncio.gather(*coros)

        findings: list[ResearchSubagentFinding] = []
        merged_chunks_map: dict[tuple[UUID, int], RetrievedChunkDTO] = {}
        for finding, hits in results:
            findings.append(finding)
            for hit in hits:
                key = (hit.chunk.document_id, hit.chunk.chunk_index)
                existing = merged_chunks_map.get(key)
                if existing is None or hit.score > existing.score:
                    merged_chunks_map[key] = hit
            if on_step:
                await on_step(
                    {
                        "id": finding.id,
                        "kind": "research_agent",
                        "label": f"Researcher #{finding.id.split('_')[-1]}: {finding.task[:64]}",
                        "status": "error" if finding.status == "failed" else "completed",
                        "detail": f"{finding.chunks_retrieved} chunk(s) • {finding.summary[:120]}",
                        "duration_ms": finding.duration_ms,
                    }
                )

        merged_hits = sorted(merged_chunks_map.values(), key=lambda h: h.score, reverse=True)
        merged_context = self._context.build(merged_hits)

        if not merged_hits:
            if not allow_general_fallback:
                if on_step:
                    await on_step(
                        {
                            "id": "synthesis",
                            "label": "Synthesis skipped (no matching workspace evidence)",
                            "status": "completed",
                        }
                    )
                return DeepResearchReportResponse(
                    query=query,
                    plan_markdown=plan_md,
                    report_markdown=EMPTY_RETRIEVAL_MESSAGE,
                    grounded=False,
                    subagents=findings,
                    citations=[],
                    provider="none",
                    model="none",
                    duration_ms=int((time.perf_counter() - started) * 1000),
                )

            fallback_msgs: list[ChatMessage] = [
                ChatMessage(
                    role="system",
                    content=(
                        custom_system_prompt
                        or "You are a helpful enterprise assistant. No matching workspace docs "
                        "were found; note clearly that this answer uses general model knowledge."
                    ),
                ),
                *(history or []),
                ChatMessage(role="user", content=query),
            ]
            gen = await self._llm.complete(
                messages=fallback_msgs,
                provider_name=provider,
                model=model,
                temperature=temperature,
            )
            return DeepResearchReportResponse(
                query=query,
                plan_markdown=plan_md,
                report_markdown=gen.content,
                grounded=False,
                subagents=findings,
                citations=[],
                provider=gen.provider,
                model=gen.model,
                duration_ms=int((time.perf_counter() - started) * 1000),
            )

        if on_step:
            await on_step(
                {
                    "id": "synthesis",
                    "label": "Synthesizing grounded research report",
                    "status": "running",
                    "detail": f"Consolidating {len(merged_context.citations)} source citations...",
                }
            )

        subagent_digest = "\n\n".join(
            f"### Track {idx}: {f.task}\n{f.summary}" for idx, f in enumerate(findings, start=1)
        )
        synthesis_system = (
            f"{custom_system_prompt.strip()}\n\n"
            if custom_system_prompt
            else ""
        ) + (
            "You are CUBE Deep Research Synthesizer. Produce a structured Markdown report "
            "answering the user's question based STRICTLY on retrieved workspace evidence and "
            "subagent findings below.\n"
            "Rules:\n"
            "1. Cite supporting claims inline with [Source N] matching the numbered blocks.\n"
            "2. Organize with clean ## headings, key findings, comparisons/tables where helpful, "
            "and actionable conclusions.\n"
            "3. Never fabricate citations, metrics, or sources not present in the context."
        )

        synthesis_messages: list[ChatMessage] = [
            ChatMessage(role="system", content=synthesis_system),
            *(history or []),
            ChatMessage(
                role="user",
                content=(
                    f"Research Question: {query}\n\n"
                    f"Research Plan:\n{plan_md}\n\n"
                    f"Subagent Digests:\n{subagent_digest}\n\n"
                    f"Numbered Grounding Sources:\n{merged_context.context_text}"
                ),
            ),
        ]
        final_resp = await self._llm.complete(
            messages=synthesis_messages,
            provider_name=provider,
            model=model,
            temperature=temperature,
            max_tokens=2200,
        )

        duration_ms = int((time.perf_counter() - started) * 1000)
        if on_step:
            await on_step(
                {
                    "id": "synthesis",
                    "label": "Generated grounded research report",
                    "status": "completed",
                    "detail": f"{len(merged_context.citations)} cited sources",
                    "duration_ms": duration_ms,
                }
            )

        return DeepResearchReportResponse(
            query=query,
            plan_markdown=plan_md,
            report_markdown=final_resp.content,
            grounded=bool(merged_context.citations),
            subagents=findings,
            citations=merged_context.citations,
            provider=final_resp.provider,
            model=final_resp.model,
            duration_ms=duration_ms,
        )
