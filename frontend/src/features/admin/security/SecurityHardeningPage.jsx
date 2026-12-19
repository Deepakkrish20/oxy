import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  History,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import {
  useSecurityConfigQuery,
  useUpdateSecurityConfigMutation,
} from '@/hooks/useSecurityAuditQueries';

const SPECIAL_CHARACTERS = '!@#$%^&*()_+-=[]{}|;:,.<>?';

const SECURITY_AUDIT_CATEGORIES = [
  {
    id: 'authentication',
    label: 'Authentication',
    description: 'Registrations, logins, failed attempts, and password changes.',
  },
  {
    id: 'user_and_group_management',
    label: 'User & Group Management',
    description: 'Invites, role changes, custom roles, and group membership edits.',
  },
  {
    id: 'configuration',
    label: 'Workspace Configuration',
    description: 'Security hardening policies, LLM provider settings, and workspace defaults.',
  },
  {
    id: 'credential_access',
    label: 'Credential & Key Access',
    description: 'Personal access token and service API key creation or revocation.',
  },
  {
    id: 'data_export',
    label: 'Compliance Data Exports',
    description: 'Audit log exports and workspace usage report downloads.',
  },
];

const ACTIVITY_AUDIT_CATEGORIES = [
  { id: 'chat', label: 'Chat Sessions', description: 'Prompt turns and assistant completions.' },
  { id: 'search', label: 'Hybrid Search', description: 'Semantic and keyword search executions.' },
  { id: 'llm_gateway', label: 'LLM Gateway', description: 'Direct model dispatch and fallback calls.' },
  { id: 'file_download', label: 'Document Downloads', description: 'Indexed document file exports.' },
];

function SwitchRow({ title, description, checked, onChange, disabled = false }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="space-y-0.5">
        <div className="text-xs font-semibold text-[var(--text-05)]">{title}</div>
        {description && (
          <p className="text-[11px] leading-relaxed text-[var(--text-03)]">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
          checked ? 'bg-[var(--theme-primary-05)]' : 'bg-[var(--background-neutral-02)]'
        }`}
      >
        <span
          className={`block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
}

export function SecurityHardeningPage() {
  const securityQuery = useSecurityConfigQuery();
  const updateMutation = useUpdateSecurityConfigMutation();

  const [draft, setDraft] = useState(null);
  const [domainInput, setDomainInput] = useState('');
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    if (securityQuery.data?.data) {
      setDraft(securityQuery.data.data);
    }
  }, [securityQuery.data]);

  const applyPatch = async (patch, successText = 'Security setting saved.') => {
    if (!draft) return;
    setBanner(null);
    setDraft((prev) => ({ ...prev, ...patch }));
    try {
      const res = await updateMutation.mutateAsync(patch);
      if (res?.data) {
        setDraft(res.data);
      }
      setBanner({ type: 'success', text: successText });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.detail || 'Could not update security configuration.',
      });
      if (securityQuery.data?.data) {
        setDraft(securityQuery.data.data);
      }
    }
  };

  const handleAddDomain = (e) => {
    e.preventDefault();
    const cleaned = domainInput.trim().toLowerCase().replace(/^@+/, '');
    if (!cleaned || !cleaned.includes('.')) {
      setBanner({ type: 'error', text: 'Enter a valid domain such as company.com.' });
      return;
    }
    const existing = draft?.valid_email_domains || [];
    if (existing.includes(cleaned)) {
      setDomainInput('');
      return;
    }
    setDomainInput('');
    void applyPatch(
      { valid_email_domains: [...existing, cleaned] },
      `Added allowed domain "${cleaned}".`
    );
  };

  const handleRemoveDomain = (domain) => {
    const existing = draft?.valid_email_domains || [];
    void applyPatch(
      { valid_email_domains: existing.filter((d) => d !== domain) },
      `Removed domain "${domain}".`
    );
  };

  const toggleAuditCategory = (catId) => {
    const current = draft?.audit_event_categories || [];
    const next = current.includes(catId)
      ? current.filter((c) => c !== catId)
      : [...current, catId];
    void applyPatch({ audit_event_categories: next }, 'Audit category tracking updated.');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Security &amp; Hardening
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Enforce authentication policies, password complexity, privacy safeguards, SSRF limits, and audit streams.
            </p>
          </div>
        </div>

        <Link
          to={ROUTES.ADMIN_AUDIT_LOGS}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2 text-xs font-medium text-[var(--text-04)] hover:text-[var(--text-05)]"
        >
          <History className="h-3.5 w-3.5" />
          <span>View Audit Logs</span>
          <ExternalLink className="h-3 w-3 opacity-60" />
        </Link>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            banner.type === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-400'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss notice">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {securityQuery.isLoading || !draft ? (
        <div className="flex h-56 items-center justify-center rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--text-03)]" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Authentication & Sign-Up */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--text-04)] uppercase">
              <KeyRound className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
              <span>Authentication &amp; Sign-Up</span>
            </div>
            <div className="divide-y divide-[var(--border-01)] rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
              <SwitchRow
                title="Track External IdP Session Expiry"
                description="Re-check SSO/OIDC token expiration claims when refreshing workspace sessions."
                checked={draft.track_external_idp_expiry}
                onChange={(v) => void applyPatch({ track_external_idp_expiry: v })}
              />
              <SwitchRow
                title="Allow Same-Provider Subject Relink"
                description="Permit verified users to re-associate matching SSO identities without recreating profiles."
                checked={draft.allow_same_provider_subject_relink}
                onChange={(v) => void applyPatch({ allow_same_provider_subject_relink: v })}
              />
              <SwitchRow
                title="Invite-Only Workspace Registration"
                description="Block public self-signups after workspace creation; admins must provision accounts."
                checked={draft.invite_only_enabled}
                onChange={(v) => void applyPatch({ invite_only_enabled: v })}
              />
              <SwitchRow
                title="Password Authentication Lockdown"
                description="Disable password sign-in and password registration across this workspace."
                checked={!draft.password_auth_enabled}
                onChange={(locked) => void applyPatch({ password_auth_enabled: !locked })}
              />

              <div className="space-y-3 pt-4">
                <div>
                  <div className="text-xs font-semibold text-[var(--text-05)]">
                    Allowed Email Domains
                  </div>
                  <p className="text-[11px] text-[var(--text-03)]">
                    When set, only users with an email matching one of these domains may register. Leave empty to permit any domain.
                  </p>
                </div>
                <form onSubmit={handleAddDomain} className="flex gap-2">
                  <input
                    type="text"
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    placeholder="e.g. company.com"
                    className="cube-input flex-1 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--theme-primary-05)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Domain</span>
                  </button>
                </form>
                {(draft.valid_email_domains || []).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {draft.valid_email_domains.map((dom) => (
                      <span
                        key={dom}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-01)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-05)]"
                      >
                        <span>@{dom}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDomain(dom)}
                          aria-label={`Remove ${dom}`}
                          className="text-[var(--text-03)] hover:text-rose-400"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Password Policy */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--text-04)] uppercase">
              <Lock className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
              <span>Password Policy</span>
            </div>
            <div className="divide-y divide-[var(--border-01)] rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
              <div className="grid gap-4 pb-4 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-05)]">Minimum Length (6–128)</span>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={6}
                      max={128}
                      value={draft.password_min_length}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          password_min_length: Number(e.target.value || 8),
                        }))
                      }
                      className="cube-input flex-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void applyPatch({ password_min_length: Number(draft.password_min_length) })
                      }
                      className="rounded-xl border border-[var(--border-01)] px-3 py-1.5 text-xs font-medium text-[var(--text-04)] hover:text-[var(--text-05)]"
                    >
                      Apply
                    </button>
                  </div>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-05)]">Maximum Length (8–256)</span>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={8}
                      max={256}
                      value={draft.password_max_length}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          password_max_length: Number(e.target.value || 64),
                        }))
                      }
                      className="cube-input flex-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void applyPatch({ password_max_length: Number(draft.password_max_length) })
                      }
                      className="rounded-xl border border-[var(--border-01)] px-3 py-1.5 text-xs font-medium text-[var(--text-04)] hover:text-[var(--text-05)]"
                    >
                      Apply
                    </button>
                  </div>
                </label>
              </div>

              <SwitchRow
                title="Require Uppercase Character"
                description="Passwords must include at least one uppercase letter (A–Z)."
                checked={draft.password_require_uppercase}
                onChange={(v) => void applyPatch({ password_require_uppercase: v })}
              />
              <SwitchRow
                title="Require Lowercase Character"
                description="Passwords must include at least one lowercase letter (a–z)."
                checked={draft.password_require_lowercase}
                onChange={(v) => void applyPatch({ password_require_lowercase: v })}
              />
              <SwitchRow
                title="Require Numeric Digit"
                description="Passwords must include at least one digit (0–9)."
                checked={draft.password_require_digit}
                onChange={(v) => void applyPatch({ password_require_digit: v })}
              />
              <SwitchRow
                title="Require Special Character"
                description={`Must include at least one symbol from: ${SPECIAL_CHARACTERS}`}
                checked={draft.password_require_special_char}
                onChange={(v) => void applyPatch({ password_require_special_char: v })}
              />
            </div>
          </section>

          {/* Admin Controls & Privacy */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--text-04)] uppercase">
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
              <span>Admin Controls &amp; Privacy</span>
            </div>
            <div className="divide-y divide-[var(--border-01)] rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
              <div className="grid gap-4 pb-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-[var(--text-05)]">User Directory Access</span>
                  <select
                    value={draft.user_directory_admin_only ? 'admins_only' : 'all_users'}
                    onChange={(e) =>
                      void applyPatch({ user_directory_admin_only: e.target.value === 'admins_only' })
                    }
                    className="cube-input text-xs"
                  >
                    <option value="all_users">All Workspace Members</option>
                    <option value="admins_only">Admins Only</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-[var(--text-05)]">Incognito Availability</span>
                  <select
                    value={draft.incognito_availability}
                    onChange={(e) => void applyPatch({ incognito_availability: e.target.value })}
                    className="cube-input text-xs"
                  >
                    <option value="off">Disabled (Off)</option>
                    <option value="everyone">Everyone</option>
                    <option value="groups">Selected Groups</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-[var(--text-05)]">Incognito Recording Mode</span>
                  <select
                    value={draft.incognito_record_mode}
                    onChange={(e) => void applyPatch({ incognito_record_mode: e.target.value })}
                    className="cube-input text-xs"
                  >
                    <option value="usage_only">Token Usage Only</option>
                    <option value="full_history">Full Audit Retention</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-[var(--text-05)]">Query History Retention</span>
                  <select
                    value={draft.query_history_type}
                    onChange={(e) => void applyPatch({ query_history_type: e.target.value })}
                    className="cube-input text-xs"
                  >
                    <option value="normal">Normal (User Attributed)</option>
                    <option value="anonymized">Anonymized</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </label>
              </div>

              <SwitchRow
                title="Mask Credential Prefixes"
                description="Hide full provider keys and PATs after issuance (display masked previews only)."
                checked={draft.mask_credential_prefix}
                onChange={(v) => void applyPatch({ mask_credential_prefix: v })}
              />
              <SwitchRow
                title="Connector Group Restrictions"
                description="Allow administrators to scope external connectors and document sets to specific user groups."
                checked={draft.allow_connector_group_restrictions}
                onChange={(v) => void applyPatch({ allow_connector_group_restrictions: v })}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-xs">
                <div>
                  <div className="font-semibold text-[var(--text-05)]">Session Idle Lifetime (Minutes)</div>
                  <p className="text-[11px] text-[var(--text-03)]">
                    Configure workspace session lifetime before re-authentication (15–43200 min).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={15}
                    max={43200}
                    value={draft.session_timeout_minutes}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        session_timeout_minutes: Number(e.target.value || 1440),
                      }))
                    }
                    className="cube-input w-28 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void applyPatch({
                        session_timeout_minutes: Number(draft.session_timeout_minutes),
                      })
                    }
                    className="rounded-xl border border-[var(--border-01)] px-3 py-2 text-xs font-medium text-[var(--text-04)] hover:text-[var(--text-05)]"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Network Safety & SSRF */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--text-04)] uppercase">
              <Globe className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
              <span>Network Safety &amp; SSRF</span>
            </div>
            <div className="divide-y divide-[var(--border-01)] rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
              <SwitchRow
                title="Custom LLM Config Environment Injection"
                description="Allow environment variable references inside custom LLM provider base URLs and headers."
                checked={draft.llm_custom_config_env_injection}
                onChange={(v) => void applyPatch({ llm_custom_config_env_injection: v })}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-xs">
                <div className="max-w-lg">
                  <div className="font-semibold text-[var(--text-05)]">SSRF Protection Level</div>
                  <p className="text-[11px] text-[var(--text-03)]">
                    Guard outbound web scrapers, connectors, and custom LLM providers from targeting internal metadata or RFC1918 addresses.
                  </p>
                </div>
                <select
                  value={draft.ssrf_protection_level}
                  onChange={(e) => void applyPatch({ ssrf_protection_level: e.target.value })}
                  className="cube-input w-64 text-xs"
                >
                  <option value="validate_all">Validate All Outbound URLs</option>
                  <option value="validate_llm">Validate LLM Providers Only</option>
                  <option value="allow_private_network">Allow Private Network (LAN/Docker)</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>
            </div>
          </section>

          {/* Audit Streaming Policy */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--text-04)] uppercase">
                <History className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                <span>Audit Log Categories</span>
              </div>
              <Link
                to={ROUTES.ADMIN_AUDIT_LOGS}
                className="text-xs font-medium text-[var(--theme-primary-05)] hover:underline"
              >
                Open Audit Log Explorer →
              </Link>
            </div>
            <div className="divide-y divide-[var(--border-01)] rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
              <SwitchRow
                title="Enable Audit Telemetry Stream"
                description="Capture structured JSON audit logs in PostgreSQL across workspace operations."
                checked={draft.audit_logging_enabled}
                onChange={(v) => void applyPatch({ audit_logging_enabled: v })}
              />
              {SECURITY_AUDIT_CATEGORIES.map((cat) => (
                <SwitchRow
                  key={cat.id}
                  title={cat.label}
                  description={cat.description}
                  checked={(draft.audit_event_categories || []).includes(cat.id)}
                  onChange={() => toggleAuditCategory(cat.id)}
                />
              ))}
              {ACTIVITY_AUDIT_CATEGORIES.map((cat) => (
                <SwitchRow
                  key={cat.id}
                  title={cat.label}
                  description={cat.description}
                  checked={(draft.audit_event_categories || []).includes(cat.id)}
                  onChange={() => toggleAuditCategory(cat.id)}
                />
              ))}
              <SwitchRow
                title="Include Query Text in Activity Logs"
                description="Include redacted-safe prompt text excerpts inside activity telemetry records."
                checked={draft.audit_include_query_text}
                onChange={(v) => void applyPatch({ audit_include_query_text: v })}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
