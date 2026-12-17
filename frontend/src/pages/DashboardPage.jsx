import { Activity, RefreshCw, Server } from 'lucide-react';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useHealthQuery } from '@/hooks/useHealthQuery';

export function DashboardPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useHealthQuery();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Platform Foundation Status</h2>
          <p className="text-sm text-slate-600">
            Live connectivity check between React frontend, FastAPI backend, and backing services.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh Health
        </button>
      </div>

      {isLoading && <LoadingState message="Checking backend API and dependencies..." />}

      {isError && (
        <ErrorState
          title="Backend API Unreachable"
          message={error?.message || 'Unable to reach /api/v1/health.'}
          onRetry={refetch}
        />
      )}

      {data && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-sky-50 p-2.5 text-sky-600">
                  <Activity className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{data.data.service}</h3>
                  <p className="text-xs text-slate-500">
                    v{data.data.version} · {data.data.environment}
                  </p>
                </div>
              </div>
              <p className="text-xs font-medium text-slate-600">{data.message}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {Object.entries(data.data.dependencies || {}).map(([name, dep]) => (
              <div key={name} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-800">
                    <Server className="h-4 w-4 text-slate-500" />
                    <span className="text-sm font-semibold capitalize">{name}</span>
                  </div>
                  <StatusBadge status={dep.status} />
                </div>
                {dep.details?.error && (
                  <p className="mt-3 break-words text-xs text-red-600">{dep.details.error}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
