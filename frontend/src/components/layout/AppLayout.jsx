import { Outlet, useLocation } from 'react-router-dom';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { GlobalCommandMenu } from '@/components/layout/GlobalCommandMenu';
import { TopContextBar } from '@/components/layout/TopContextBar';
import { ROUTES } from '@/constants/routes';

export function AppLayout() {
  const location = useLocation();
  const isChatRoute = location.pathname.startsWith(ROUTES.CHAT);

  return (
    <div className="theme-transition relative flex h-screen overflow-hidden bg-[var(--background-tint-01)] text-[var(--text-04)]">
      <AppSidebar />
      <GlobalCommandMenu />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopContextBar className={isChatRoute ? 'md:hidden' : ''} />
        <main
          className={
            isChatRoute ? 'flex-1 overflow-hidden' : 'flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8'
          }
        >
          <div className={isChatRoute ? 'h-full w-full' : 'mx-auto max-w-6xl'}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
