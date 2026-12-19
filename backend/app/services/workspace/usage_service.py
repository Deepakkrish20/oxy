"""Service aggregating real token usage analytics and enforcing workspace spending caps."""

from collections import defaultdict
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ForbiddenException, NotFoundException
from app.db.models import Agent, Conversation, Message, Organization, User, UserGroup
from app.schemas.usage import (
    AgentUsageMetric,
    DailyUsagePoint,
    GroupLimitItem,
    LimitRule,
    SpendingLimitsConfig,
    SpendingLimitsUpdateRequest,
    UsageAnalyticsResponse,
    UserUsageRow,
)

# Conservative blended fallback rate ($0.50 per 1M tokens) when provider reports cloud/local tokens.
_BLENDED_COST_PER_1K_USD = 0.0005


def _extract_tokens(meta: dict) -> tuple[int, int, int, float]:
    usage = meta.get("usage")
    if not isinstance(usage, dict):
        return 0, 0, 0, 0.0
    prompt = int(usage.get("prompt_tokens") or usage.get("input_tokens") or 0)
    completion = int(usage.get("completion_tokens") or usage.get("output_tokens") or 0)
    total = int(usage.get("total_tokens") or (prompt + completion))
    cost = (total / 1000.0) * _BLENDED_COST_PER_1K_USD
    return prompt, completion, total, round(cost, 6)


def _period_cutoff(period: str) -> datetime:
    now = datetime.now(UTC)
    if period == "daily":
        return now - timedelta(days=1)
    if period == "weekly":
        return now - timedelta(days=7)
    return now - timedelta(days=30)


class UsageAnalyticsService:
    """Computes live token/message/feedback analytics and enforces spending budgets."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_org(self, organization_id: UUID) -> Organization:
        org = self._db.execute(
            select(Organization).where(Organization.id == organization_id)
        ).scalar_one_or_none()
        if org is None:
            raise NotFoundException("Organization not found.")
        return org

    def _compute_org_window_usage(
        self, organization_id: UUID, since: datetime
    ) -> tuple[int, float, dict[UUID, tuple[int, float]]]:
        rows = self._db.execute(
            select(Message, Conversation.user_id)
            .join(Conversation, Message.conversation_id == Conversation.id)
            .where(
                Message.organization_id == organization_id,
                Message.role == "assistant",
                Message.created_at >= since,
            )
        ).all()
        total_tokens = 0
        total_cost = 0.0
        per_user: dict[UUID, list[float]] = defaultdict(lambda: [0, 0.0])

        for msg, uid in rows:
            _, _, tok, cost = _extract_tokens(dict(msg.metadata_json or {}))
            total_tokens += tok
            total_cost += cost
            per_user[uid][0] += tok
            per_user[uid][1] += cost

        return (
            total_tokens,
            round(total_cost, 4),
            {uid: (int(vals[0]), round(vals[1], 4)) for uid, vals in per_user.items()},
        )

    def get_spending_limits(self, organization_id: UUID) -> SpendingLimitsConfig:
        """Return spending budgets paired with live period usage."""
        org = self._get_org(organization_id)
        raw_limits = dict((org.settings_json or {}).get("spending_limits") or {})
        cfg = SpendingLimitsConfig(**raw_limits)

        pool_tokens, pool_cost, per_user_map = self._compute_org_window_usage(
            organization_id, _period_cutoff(cfg.workspace_pool.period)
        )
        cfg.workspace_pool.used_tokens = pool_tokens
        cfg.workspace_pool.spent_usd = pool_cost

        user_tokens, user_cost, _ = (
            (pool_tokens, pool_cost, per_user_map)
            if cfg.per_user_default.period == cfg.workspace_pool.period
            else self._compute_org_window_usage(
                organization_id, _period_cutoff(cfg.per_user_default.period)
            )
        )
        cfg.per_user_default.used_tokens = max(
            [v[0] for v in per_user_map.values()] or [0]
        )
        cfg.per_user_default.spent_usd = max(
            [v[1] for v in per_user_map.values()] or [0.0]
        )
        _ = (user_tokens, user_cost)

        groups = list(
            self._db.execute(
                select(UserGroup).where(UserGroup.organization_id == organization_id)
            )
            .scalars()
            .all()
        )
        saved_by_gid = {item.group_id: item for item in cfg.group_limits}
        hydrated_groups: list[GroupLimitItem] = []
        for g in groups:
            existing = saved_by_gid.get(g.id)
            if existing:
                hydrated_groups.append(
                    GroupLimitItem(
                        group_id=g.id,
                        group_name=g.name,
                        enabled=existing.enabled,
                        limit_usd=existing.limit_usd,
                        token_limit=existing.token_limit,
                        period=existing.period,
                        spent_usd=0.0,
                        used_tokens=0,
                    )
                )
            else:
                hydrated_groups.append(
                    GroupLimitItem(group_id=g.id, group_name=g.name, enabled=False)
                )
        cfg.group_limits = hydrated_groups
        return cfg

    def update_spending_limits(
        self, organization_id: UUID, payload: SpendingLimitsUpdateRequest
    ) -> SpendingLimitsConfig:
        """Persist workspace, per-user, and per-group spending limits cleanly."""
        org = self._get_org(organization_id)
        raw = dict(org.settings_json or {})
        cleaned = SpendingLimitsConfig(
            enforce_limits=payload.enforce_limits,
            workspace_pool=LimitRule(**payload.workspace_pool.model_dump()),
            per_user_default=LimitRule(**payload.per_user_default.model_dump()),
            group_limits=payload.group_limits,
        )
        raw["spending_limits"] = cleaned.model_dump(mode="json")
        org.settings_json = raw
        self._db.commit()
        self._db.refresh(org)
        return self.get_spending_limits(organization_id)

    def assert_within_budget(self, organization_id: UUID, user_id: UUID) -> None:
        """Block new LLM generations cleanly when enforcement is enabled and cap exceeded."""
        cfg = self.get_spending_limits(organization_id)
        if not cfg.enforce_limits:
            return
        if cfg.workspace_pool.enabled and cfg.workspace_pool.token_limit > 0:
            if cfg.workspace_pool.used_tokens >= cfg.workspace_pool.token_limit:
                raise ForbiddenException(
                    "Workspace token spending limit reached for the current billing window."
                )
        if cfg.per_user_default.enabled and cfg.per_user_default.token_limit > 0:
            _, _, per_user_map = self._compute_org_window_usage(
                organization_id, _period_cutoff(cfg.per_user_default.period)
            )
            user_used, user_cost = per_user_map.get(user_id, (0, 0.0))
            if user_used >= cfg.per_user_default.token_limit or (
                cfg.per_user_default.limit_usd > 0 and user_cost >= cfg.per_user_default.limit_usd
            ):
                raise ForbiddenException(
                    "Your personal spending rate limit has been reached for this period."
                )

    def get_usage_analytics(
        self,
        organization_id: UUID,
        days: int = 30,
        user_id_filter: UUID | None = None,
    ) -> UsageAnalyticsResponse:
        """Compute daily series, agent counts, and per-user token/cost totals."""
        bounded_days = max(1, min(365, int(days)))
        now = datetime.now(UTC)
        since = (now - timedelta(days=bounded_days - 1)).replace(
            hour=0, minute=0, second=0, microsecond=0
        )

        stmt = (
            select(Message, Conversation)
            .join(Conversation, Message.conversation_id == Conversation.id)
            .where(
                Message.organization_id == organization_id,
                Message.created_at >= since,
            )
        )
        if user_id_filter is not None:
            stmt = stmt.where(Conversation.user_id == user_id_filter)

        rows = self._db.execute(stmt).all()

        # Pre-seed date buckets so charts have continuous days
        daily_map: dict[str, dict[str, float | int]] = {}
        for i in range(bounded_days):
            day_str = (since + timedelta(days=i)).strftime("%Y-%m-%d")
            daily_map[day_str] = {
                "messages": 0,
                "total_tokens": 0,
                "estimated_cost_usd": 0.0,
                "thumbs_up": 0,
                "thumbs_down": 0,
            }

        agent_names = {
            row.id: row.name
            for row in self._db.execute(
                select(Agent).where(Agent.organization_id == organization_id)
            )
            .scalars()
            .all()
        }
        users_map = {
            u.id: u
            for u in self._db.execute(
                select(User).where(User.organization_id == organization_id)
            )
            .scalars()
            .all()
        }

        conv_ids: set[UUID] = set()
        active_user_ids: set[UUID] = set()
        total_messages = 0
        total_prompt = 0
        total_completion = 0
        total_tokens = 0
        total_cost = 0.0
        thumbs_up = 0
        thumbs_down = 0

        agent_buckets: dict[str, dict[str, int]] = defaultdict(
            lambda: {"messages": 0, "total_tokens": 0}
        )
        user_buckets: dict[UUID, dict[str, float | int]] = defaultdict(
            lambda: {
                "messages": 0,
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "total_tokens": 0,
                "estimated_cost_usd": 0.0,
            }
        )

        for msg, conv in rows:
            conv_ids.add(conv.id)
            active_user_ids.add(conv.user_id)
            day_key = msg.created_at.strftime("%Y-%m-%d")
            day_bucket = daily_map.get(day_key)

            if msg.role == "user":
                continue

            total_messages += 1
            prompt_tok, comp_tok, msg_tok, msg_cost = _extract_tokens(
                dict(msg.metadata_json or {})
            )
            total_prompt += prompt_tok
            total_completion += comp_tok
            total_tokens += msg_tok
            total_cost += msg_cost

            if msg.feedback == "up":
                thumbs_up += 1
            elif msg.feedback == "down":
                thumbs_down += 1

            if day_bucket is not None:
                day_bucket["messages"] = int(day_bucket["messages"]) + 1
                day_bucket["total_tokens"] = int(day_bucket["total_tokens"]) + msg_tok
                day_bucket["estimated_cost_usd"] = round(
                    float(day_bucket["estimated_cost_usd"]) + msg_cost, 6
                )
                if msg.feedback == "up":
                    day_bucket["thumbs_up"] = int(day_bucket["thumbs_up"]) + 1
                elif msg.feedback == "down":
                    day_bucket["thumbs_down"] = int(day_bucket["thumbs_down"]) + 1

            ag_key = str(conv.agent_id) if conv.agent_id else "default"
            agent_buckets[ag_key]["messages"] += 1
            agent_buckets[ag_key]["total_tokens"] += msg_tok

            ub = user_buckets[conv.user_id]
            ub["messages"] = int(ub["messages"]) + 1
            ub["prompt_tokens"] = int(ub["prompt_tokens"]) + prompt_tok
            ub["completion_tokens"] = int(ub["completion_tokens"]) + comp_tok
            ub["total_tokens"] = int(ub["total_tokens"]) + msg_tok
            ub["estimated_cost_usd"] = round(float(ub["estimated_cost_usd"]) + msg_cost, 6)

        daily_series = [
            DailyUsagePoint(
                date=date_str,
                messages=int(vals["messages"]),
                total_tokens=int(vals["total_tokens"]),
                estimated_cost_usd=round(float(vals["estimated_cost_usd"]), 4),
                thumbs_up=int(vals["thumbs_up"]),
                thumbs_down=int(vals["thumbs_down"]),
            )
            for date_str, vals in sorted(daily_map.items())
        ]

        by_agent = [
            AgentUsageMetric(
                agent_id=None if ag_key == "default" else ag_key,
                agent_name="Default CUBE Assistant"
                if ag_key == "default"
                else agent_names.get(UUID(ag_key), "Specialized Agent"),
                messages=vals["messages"],
                total_tokens=vals["total_tokens"],
            )
            for ag_key, vals in sorted(
                agent_buckets.items(), key=lambda kv: kv[1]["messages"], reverse=True
            )
        ]

        by_user: list[UserUsageRow] = []
        for uid, vals in sorted(
            user_buckets.items(), key=lambda kv: int(kv[1]["total_tokens"]), reverse=True
        ):
            user_obj = users_map.get(uid)
            by_user.append(
                UserUsageRow(
                    user_id=uid,
                    email=user_obj.email if user_obj else str(uid),
                    full_name=user_obj.full_name if user_obj else "Workspace Member",
                    messages=int(vals["messages"]),
                    prompt_tokens=int(vals["prompt_tokens"]),
                    completion_tokens=int(vals["completion_tokens"]),
                    total_tokens=int(vals["total_tokens"]),
                    estimated_cost_usd=round(float(vals["estimated_cost_usd"]), 4),
                )
            )

        return UsageAnalyticsResponse(
            days=bounded_days,
            total_messages=total_messages,
            total_conversations=len(conv_ids),
            active_users=len(active_user_ids),
            total_prompt_tokens=total_prompt,
            total_completion_tokens=total_completion,
            total_tokens=total_tokens,
            estimated_cost_usd=round(total_cost, 4),
            thumbs_up=thumbs_up,
            thumbs_down=thumbs_down,
            daily_series=daily_series,
            by_agent=by_agent,
            by_user=by_user,
        )
