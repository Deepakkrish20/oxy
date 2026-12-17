import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { AppLayout } from '@/components/layout/AppLayout';
import { ROUTES } from '@/constants/routes';
import { DashboardPage } from '@/pages/DashboardPage';
import { FeaturePlaceholderPage } from '@/pages/FeaturePlaceholderPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ProtectedRoute } from '@/routes/ProtectedRoute';

const queryClient = new QueryClient();

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route path={ROUTES.LOGIN} element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path={ROUTES.HOME} element={<DashboardPage />} />
                <Route
                  path={ROUTES.CHAT}
                  element={
                    <FeaturePlaceholderPage
                      title="AI Assistant & Chat"
                      owner="Member 2 (UI) + Member 1 (RAG & LLM)"
                      description="Multi-provider chat interface, streaming responses, and conversation history will be built here."
                    />
                  }
                />
                <Route
                  path={ROUTES.DOCUMENTS}
                  element={
                    <FeaturePlaceholderPage
                      title="Document Management"
                      owner="Member 2 (UI) + Member 3 (Upload & Parsing)"
                      description="Enterprise document upload, MinIO storage tracking, and async Celery ingestion status."
                    />
                  }
                />
                <Route
                  path={ROUTES.KNOWLEDGE_BASE}
                  element={
                    <FeaturePlaceholderPage
                      title="Knowledge Bases & Connectors"
                      owner="Member 2 (UI) + Member 3 (Connectors)"
                      description="Manage tenant-isolated knowledge bases, pgvector collections, and external data connectors."
                    />
                  }
                />
                <Route
                  path={ROUTES.AGENTS}
                  element={
                    <FeaturePlaceholderPage
                      title="AI Agents & Tools"
                      owner="Member 2 (UI) + Member 1 (Agents)"
                      description="Configure specialized enterprise assistants, system prompts, and tool bindings."
                    />
                  }
                />
                <Route
                  path={ROUTES.ADMIN}
                  element={
                    <FeaturePlaceholderPage
                      title="Admin & Access Control"
                      owner="Member 2 (UI) + Member 4 (RBAC & Security)"
                      description="Manage organization users, roles, permissions, and security audit logs."
                    />
                  }
                />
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
