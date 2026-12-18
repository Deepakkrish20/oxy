"""Shared ORM models exported for Alembic discovery and repository access.

Planned Phase 1+ entity modules (to be added by respective module owners):
- Permission, AuditLog -> Member 4 (security & admin)
- Agent -> Member 1 (agents)
"""

from app.db.models.agent import Agent, AgentKnowledgeBase
from app.db.models.conversation import Conversation, Message
from app.db.models.knowledge import Document, DocumentChunk, KnowledgeBase
from app.db.models.organization import Organization
from app.db.models.user import Role, User

__all__ = [
    "Agent",
    "AgentKnowledgeBase",
    "Organization",
    "Role",
    "User",
    "KnowledgeBase",
    "Document",
    "DocumentChunk",
    "Conversation",
    "Message",
]
