import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { AppLayout } from '@/components/layout/AppLayout';
import { ROUTES } from '@/constants/routes';
import { AdminPage } from '@/features/admin';
import { AdminAgentsPage } from '@/features/admin/agents/AdminAgentsPage';
import { ConnectorsCatalogPage } from '@/features/admin/connectors/ConnectorsCatalogPage';
import { IndexingStatusPage } from '@/features/admin/connectors/IndexingStatusPage';
import { DocumentExplorerPage } from '@/features/admin/documents/DocumentExplorerPage';
import { DocumentSetsPage } from '@/features/admin/documents/DocumentSetsPage';
import { IndexSettingsPage } from '@/features/admin/documents/IndexSettingsPage';
import { GroupsManagementPage } from '@/features/admin/GroupsManagementPage';
import { AIProvidersPage } from '@/features/admin/llm/AIProvidersPage';
import { ChatPreferencesAdminPage } from '@/features/admin/llm/ChatPreferencesAdminPage';
import { DefaultModelsPage } from '@/features/admin/llm/DefaultModelsPage';
import { ImageGenerationAdminPage } from '@/features/admin/llm/ImageGenerationAdminPage';
import { WebSearchAdminPage } from '@/features/admin/llm/WebSearchAdminPage';
import { SandboxStatusPage } from '@/features/admin/sandbox/SandboxStatusPage';
import { AuditLogsPage } from '@/features/admin/security/AuditLogsPage';
import { SecurityHardeningPage } from '@/features/admin/security/SecurityHardeningPage';
import { ServiceAccountsPage } from '@/features/admin/ServiceAccountsPage';
import { AdminThemePage } from '@/features/admin/theme/AdminThemePage';
import { SpendingLimitsPage } from '@/features/admin/usage/SpendingLimitsPage';
import { WorkspaceUsagePage } from '@/features/admin/usage/WorkspaceUsagePage';
import { UsersManagementPage } from '@/features/admin/UsersManagementPage';
import { AgentsPage } from '@/features/agents';
import { ArtifactViewerPage } from '@/features/artifacts/ArtifactViewerPage';
import { ScheduledAutomationsPage } from '@/features/automations/ScheduledAutomationsPage';
import { ChatPage } from '@/features/chat';
import { IntegrationsPage } from '@/features/customize/IntegrationsPage';
import { SkillsPage } from '@/features/customize/SkillsPage';
import { DocumentsPage } from '@/features/documents';
import { KnowledgeBasePage } from '@/features/knowledge-base';
import { ProjectDetailPage } from '@/features/projects/ProjectDetailPage';
import { SearchPage } from '@/features/search/SearchPage';
import { AccountSettingsPage } from '@/features/settings/AccountSettingsPage';
import { AppearanceSettingsPage } from '@/features/settings/AppearanceSettingsPage';
import { PersonalChatPreferencesPage } from '@/features/settings/PersonalChatPreferencesPage';
import { PersonalUsagePage } from '@/features/settings/PersonalUsagePage';
import { ThirdPartyAccessPage } from '@/features/settings/ThirdPartyAccessPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LandingHeroPage } from '@/pages/LandingHeroPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { SignupPage } from '@/pages/SignupPage';
import { WorkspaceSectionPage } from '@/pages/WorkspaceSectionPage';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { clearAuthTokens, hasStoredAccessToken } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { useAppStore } from '@/store/useAppStore';

const queryClient = new QueryClient();

function AuthSessionHydrator() {
  const setCurrentUser = useAppStore((state) => state.setCurrentUser);

  useEffect(() => {
    let active = true;
    authService
      .getMe()
      .then((res) => {
        if (active && res?.data) {
          setCurrentUser(res.data);
        }
      })
      .catch(() => {
        if (active && hasStoredAccessToken()) {
          clearAuthTokens();
          setCurrentUser(null);
        }
      });
    return () => {
      active = false;
    };
  }, [setCurrentUser]);

  return null;
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthSessionHydrator />
        <BrowserRouter>
          <Routes>
            <Route path={ROUTES.HOME} element={<LandingHeroPage />} />
            <Route path={ROUTES.LOGIN} element={<LoginPage />} />
            <Route path={ROUTES.AUTH_LOGIN} element={<LoginPage />} />
            <Route path={ROUTES.AUTH_SIGNUP} element={<SignupPage />} />
            <Route path={ROUTES.AUTH_FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path={ROUTES.OVERVIEW} element={<DashboardPage />} />
                <Route path={ROUTES.CHAT} element={<ChatPage />} />
                <Route path={ROUTES.ARTIFACT_DETAIL} element={<ArtifactViewerPage />} />
                <Route path={ROUTES.SEARCH} element={<SearchPage />} />
                <Route path={ROUTES.PROJECT_DETAIL} element={<ProjectDetailPage />} />
                <Route path={ROUTES.DOCUMENTS} element={<DocumentsPage />} />
                <Route path={ROUTES.KNOWLEDGE_BASE} element={<KnowledgeBasePage />} />
                <Route path={ROUTES.AGENTS} element={<AgentsPage />} />
                <Route path={ROUTES.ADMIN} element={<AdminPage />} />

                {/* Scheduled Automations */}
                <Route path={ROUTES.SCHEDULED} element={<ScheduledAutomationsPage />} />

                {/* Customize Window */}
                <Route path={ROUTES.CUSTOMIZE_SKILLS} element={<SkillsPage />} />
                <Route path={ROUTES.CUSTOMIZE_INTEGRATIONS} element={<IntegrationsPage />} />
                <Route path={ROUTES.CUSTOMIZE_PLUGINS} element={<IntegrationsPage />} />

                {/* Settings Window */}
                <Route path={ROUTES.SETTINGS_ACCOUNT} element={<AccountSettingsPage />} />
                <Route path={ROUTES.SETTINGS_APPEARANCE} element={<AppearanceSettingsPage />} />
                <Route path={ROUTES.SETTINGS_CHAT} element={<PersonalChatPreferencesPage />} />
                <Route path={ROUTES.SETTINGS_ACCESS} element={<ThirdPartyAccessPage />} />
                <Route path={ROUTES.SETTINGS_USAGE} element={<PersonalUsagePage />} />

                {/* Admin Panel Routes */}
                <Route path={ROUTES.ADMIN_AI_PROVIDERS} element={<AIProvidersPage />} />
                <Route path={ROUTES.ADMIN_DEFAULT_MODELS} element={<DefaultModelsPage />} />
                <Route path={ROUTES.ADMIN_WEB_SEARCH} element={<WebSearchAdminPage />} />
                <Route
                  path={ROUTES.ADMIN_IMAGE_GENERATION}
                  element={<ImageGenerationAdminPage />}
                />
                <Route path={ROUTES.ADMIN_CHAT_PREFERENCES} element={<ChatPreferencesAdminPage />} />
                <Route path={ROUTES.ADMIN_AGENTS} element={<AdminAgentsPage />} />
                <Route path={ROUTES.ADMIN_SKILLS} element={<SkillsPage isAdminView />} />
                <Route
                  path={ROUTES.ADMIN_INTEGRATIONS}
                  element={<IntegrationsPage isAdminView />}
                />
                <Route path={ROUTES.ADMIN_CONNECTORS} element={<ConnectorsCatalogPage />} />
                <Route path={ROUTES.ADMIN_INDEXING_STATUS} element={<IndexingStatusPage />} />
                <Route path={ROUTES.ADMIN_DOCUMENT_SETS} element={<DocumentSetsPage />} />
                <Route path={ROUTES.ADMIN_DOCUMENT_EXPLORER} element={<DocumentExplorerPage />} />
                <Route path={ROUTES.ADMIN_INDEX_SETTINGS} element={<IndexSettingsPage />} />
                <Route path={ROUTES.ADMIN_USERS} element={<UsersManagementPage />} />
                <Route path={ROUTES.ADMIN_GROUPS} element={<GroupsManagementPage />} />
                <Route path={ROUTES.ADMIN_SERVICE_ACCOUNTS} element={<ServiceAccountsPage />} />
                <Route path={ROUTES.ADMIN_THEME} element={<AdminThemePage />} />
                <Route path={ROUTES.ADMIN_SECURITY} element={<SecurityHardeningPage />} />
                <Route path={ROUTES.ADMIN_AUDIT_LOGS} element={<AuditLogsPage />} />
                <Route path={ROUTES.ADMIN_USAGE} element={<WorkspaceUsagePage />} />
                <Route path={ROUTES.ADMIN_SPENDING_LIMITS} element={<SpendingLimitsPage />} />
                <Route path={ROUTES.ADMIN_SERVICE_STATUS} element={<DashboardPage />} />
                <Route path={ROUTES.ADMIN_SANDBOX} element={<SandboxStatusPage />} />

                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
