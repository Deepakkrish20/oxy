import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, Clock, RefreshCw } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAgentsQuery } from '@/hooks/useAgentQueries';
import { useConnectorConfigsQuery } from '@/hooks/useKnowledgeBaseQueries';
import { CUSTOMIZE_SIDEBAR_TABS, SETTINGS_SIDEBAR_TABS } from '@/lib/sidebarConfig';
import {
  BrandedSidebarHeader,
  SidebarSection,
  SidebarTab,
} from '@/components/layout/sidebars/SidebarPrimitives';

export function AgentsSidebarContent({ onNavigate }) {
  const location = useLocation();
  const navigate = useNavigate();
  const agentsQuery = useAgentsQuery({ includeInactive: false });
  const agents = agentsQuery.data?.data?.items || [];
  const activeAgentParam = new URLSearchParams(location.search).get('agentId');

  return (
    <>
      <BrandedSidebarHeader railWindow="agents" onNavigate={onNavigate} />
      <div className="cube-sidebar-scroll px-2.5 pb-4">
        <SidebarSection>
          <SidebarTab
            icon={Bot}
            to={ROUTES.AGENTS}
            selected={location.pathname === ROUTES.AGENTS}
            onClick={onNavigate}
          >
            Explore Agents
          </SidebarTab>
        </SidebarSection>

        {(agentsQuery.isLoading || agents.length > 0) && (
          <SidebarSection title="Available Agents">
            {agentsQuery.isLoading ? (
              <div className="space-y-1.5 px-2 py-1">
                <div className="h-6 animate-pulse rounded-md bg-[var(--background-tint-03)]" />
                <div className="h-6 animate-pulse rounded-md bg-[var(--background-tint-03)]" />
              </div>
            ) : (
              agents.map((agent) => (
                <SidebarTab
                  key={agent.id}
                  icon={Bot}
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
    </>
  );
}

export function ScheduledSidebarContent({ onNavigate }) {
  const location = useLocation();
  const configsQuery = useConnectorConfigsQuery();
  const connectorConfigs = configsQuery.data?.data?.items || [];

  return (
    <>
      <BrandedSidebarHeader railWindow="scheduled" onNavigate={onNavigate} />
      <div className="cube-sidebar-scroll px-2.5 pb-4">
        <SidebarSection>
          <SidebarTab
            icon={Clock}
            to={ROUTES.SCHEDULED}
            selected={location.pathname === ROUTES.SCHEDULED}
            onClick={onNavigate}
          >
            Explore Scheduled
          </SidebarTab>
        </SidebarSection>

        <SidebarSection title="Active Sync Schedules">
          {configsQuery.isLoading ? (
            <div className="space-y-1.5 px-2 py-1">
              <div className="h-6 animate-pulse rounded-md bg-[var(--background-tint-03)]" />
              <div className="h-6 animate-pulse rounded-md bg-[var(--background-tint-03)]" />
            </div>
          ) : connectorConfigs.length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-[var(--text-02)]">
              No scheduled runs configured yet.
            </p>
          ) : (
            connectorConfigs.map((cfg) => (
              <SidebarTab
                key={cfg.id}
                icon={RefreshCw}
                to={ROUTES.KNOWLEDGE_BASE}
                onClick={onNavigate}
                badge={
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                      cfg.is_enabled
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-[var(--background-tint-03)] text-[var(--text-02)]'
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
    </>
  );
}

export function CustomizeSidebarContent({ onNavigate }) {
  const location = useLocation();

  return (
    <>
      <BrandedSidebarHeader railWindow="customize" onNavigate={onNavigate} />
      <div className="cube-sidebar-scroll px-2.5 pb-4">
        <SidebarSection>
          {CUSTOMIZE_SIDEBAR_TABS.map((tab) => (
            <SidebarTab
              key={tab.id}
              icon={tab.icon}
              to={tab.to}
              selected={location.pathname === tab.to || location.pathname.startsWith(`${tab.to}/`)}
              onClick={onNavigate}
            >
              {tab.label}
            </SidebarTab>
          ))}
        </SidebarSection>
      </div>
    </>
  );
}

export function SettingsSidebarContent({ onNavigate }) {
  const location = useLocation();

  return (
    <>
      <BrandedSidebarHeader railWindow="settings" onNavigate={onNavigate} />
      <div className="cube-sidebar-scroll px-2.5 pb-4">
        <SidebarSection>
          {SETTINGS_SIDEBAR_TABS.map((tab) => (
            <SidebarTab
              key={tab.id}
              icon={tab.icon}
              to={tab.to}
              selected={location.pathname === tab.to}
              onClick={onNavigate}
            >
              {tab.label}
            </SidebarTab>
          ))}
        </SidebarSection>
      </div>
    </>
  );
}
