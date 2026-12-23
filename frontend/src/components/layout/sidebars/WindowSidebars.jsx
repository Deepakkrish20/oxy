import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, Clock, MessageSquare, RefreshCw } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAgentsQuery } from '@/hooks/useAgentQueries';
import { useConnectorConfigsQuery } from '@/hooks/useKnowledgeBaseQueries';
import { CUSTOMIZE_SIDEBAR_TABS, SETTINGS_SIDEBAR_TABS } from '@/lib/sidebarConfig';
import {
  BrandedSidebarHeader,
  SidebarFooter,
  SidebarSection,
  SidebarTab,
} from '@/components/layout/sidebars/SidebarPrimitives';

export function AgentsSidebarContent({ folded = false, onToggleFold, onNavigate }) {
  const location = useLocation();
  const navigate = useNavigate();
  const agentsQuery = useAgentsQuery({ includeInactive: false });
  const agents = agentsQuery.data?.data?.items || [];
  const activeAgentParam = new URLSearchParams(location.search).get('agentId');

  return (
    <>
      <BrandedSidebarHeader
        railWindow="agents"
        folded={folded}
        onToggleFold={onToggleFold}
        onNavigate={onNavigate}
      />
      <div className={`cube-sidebar-scroll pb-4 ${folded ? 'px-2' : 'px-2.5'}`}>
        <SidebarSection folded={folded}>
          <SidebarTab
            icon={MessageSquare}
            to={ROUTES.CHAT}
            folded={folded}
            tooltip="Back to Chats"
            onClick={onNavigate}
          >
            Back to Chats
          </SidebarTab>
          <SidebarTab
            icon={Bot}
            to={ROUTES.AGENTS}
            folded={folded}
            tooltip="Explore Agents"
            selected={location.pathname === ROUTES.AGENTS}
            onClick={onNavigate}
          >
            Explore Agents
          </SidebarTab>
        </SidebarSection>

        {(agentsQuery.isLoading || agents.length > 0) && (
          <SidebarSection title="Available Agents" folded={folded}>
            {agentsQuery.isLoading ? (
              <div className="space-y-1.5 px-2 py-1">
                <div className="h-6 animate-pulse rounded-md bg-white/10" />
                <div className="h-6 animate-pulse rounded-md bg-white/10" />
              </div>
            ) : (
              agents.map((agent) => (
                <SidebarTab
                  key={agent.id}
                  icon={Bot}
                  folded={folded}
                  tooltip={agent.name}
                  selected={activeAgentParam === String(agent.id)}
                  onClick={() => {
                    onNavigate?.();
                    navigate(`${ROUTES.CHAT}?agentId=${encodeURIComponent(agent.id)}`);
                  }}
                >
                  {agent.name}
                </SidebarTab>
              ))
            )}
          </SidebarSection>
        )}
      </div>
      <SidebarFooter mode="workspace" folded={folded} onNavigate={onNavigate} />
    </>
  );
}

export function ScheduledSidebarContent({ folded = false, onToggleFold, onNavigate }) {
  const location = useLocation();
  const configsQuery = useConnectorConfigsQuery();
  const connectorConfigs = configsQuery.data?.data?.items || [];

  return (
    <>
      <BrandedSidebarHeader
        railWindow="scheduled"
        folded={folded}
        onToggleFold={onToggleFold}
        onNavigate={onNavigate}
      />
      <div className={`cube-sidebar-scroll pb-4 ${folded ? 'px-2' : 'px-2.5'}`}>
        <SidebarSection folded={folded}>
          <SidebarTab
            icon={MessageSquare}
            to={ROUTES.CHAT}
            folded={folded}
            tooltip="Back to Chats"
            onClick={onNavigate}
          >
            Back to Chats
          </SidebarTab>
          <SidebarTab
            icon={Clock}
            to={ROUTES.SCHEDULED}
            folded={folded}
            tooltip="Explore Scheduled"
            selected={location.pathname === ROUTES.SCHEDULED}
            onClick={onNavigate}
          >
            Explore Scheduled
          </SidebarTab>
        </SidebarSection>

        <SidebarSection title="Active Sync Schedules" folded={folded}>
          {configsQuery.isLoading ? (
            <div className="space-y-1.5 px-2 py-1">
              <div className="h-6 animate-pulse rounded-md bg-white/10" />
              <div className="h-6 animate-pulse rounded-md bg-white/10" />
            </div>
          ) : connectorConfigs.length === 0 ? (
            !folded && (
              <p className="px-2.5 py-2 text-xs text-white/55">
                No scheduled runs configured yet.
              </p>
            )
          ) : (
            connectorConfigs.map((cfg) => (
              <SidebarTab
                key={cfg.id}
                icon={RefreshCw}
                to={ROUTES.KNOWLEDGE_BASE}
                folded={folded}
                tooltip={cfg.name || cfg.connector_type}
                onClick={onNavigate}
                badge={
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                      cfg.is_enabled
                        ? 'bg-emerald-400/20 text-emerald-300'
                        : 'bg-white/10 text-white/60'
                    }`}
                  >
                    {cfg.is_enabled ? 'On' : 'Off'}
                  </span>
                }
              >
                {cfg.name || cfg.connector_type}
              </SidebarTab>
            ))
          )}
        </SidebarSection>
      </div>
      <SidebarFooter mode="workspace" folded={folded} onNavigate={onNavigate} />
    </>
  );
}

export function CustomizeSidebarContent({ folded = false, onToggleFold, onNavigate }) {
  const location = useLocation();

  return (
    <>
      <BrandedSidebarHeader
        railWindow="customize"
        folded={folded}
        onToggleFold={onToggleFold}
        onNavigate={onNavigate}
      />
      <div className={`cube-sidebar-scroll pb-4 ${folded ? 'px-2' : 'px-2.5'}`}>
        <SidebarSection folded={folded}>
          <SidebarTab
            icon={MessageSquare}
            to={ROUTES.CHAT}
            folded={folded}
            tooltip="Back to Chats"
            onClick={onNavigate}
          >
            Back to Chats
          </SidebarTab>
          {CUSTOMIZE_SIDEBAR_TABS.map((tab) => (
            <SidebarTab
              key={tab.id}
              icon={tab.icon}
              to={tab.to}
              folded={folded}
              tooltip={tab.label}
              selected={location.pathname === tab.to || location.pathname.startsWith(`${tab.to}/`)}
              onClick={onNavigate}
            >
              {tab.label}
            </SidebarTab>
          ))}
        </SidebarSection>
      </div>
      <SidebarFooter mode="workspace" folded={folded} onNavigate={onNavigate} />
    </>
  );
}

export function SettingsSidebarContent({ folded = false, onToggleFold, onNavigate }) {
  const location = useLocation();

  return (
    <>
      <BrandedSidebarHeader
        railWindow="settings"
        folded={folded}
        onToggleFold={onToggleFold}
        onNavigate={onNavigate}
      />
      <div className={`cube-sidebar-scroll pb-4 ${folded ? 'px-2' : 'px-2.5'}`}>
        <SidebarSection folded={folded}>
          <SidebarTab
            icon={MessageSquare}
            to={ROUTES.CHAT}
            folded={folded}
            tooltip="Back to Chats"
            onClick={onNavigate}
          >
            Back to Chats
          </SidebarTab>
          {SETTINGS_SIDEBAR_TABS.map((tab) => (
            <SidebarTab
              key={tab.id}
              icon={tab.icon}
              to={tab.to}
              folded={folded}
              tooltip={tab.label}
              selected={location.pathname === tab.to}
              onClick={onNavigate}
            >
              {tab.label}
            </SidebarTab>
          ))}
        </SidebarSection>
      </div>
      <SidebarFooter mode="workspace" folded={folded} onNavigate={onNavigate} />
    </>
  );
}
