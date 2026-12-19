export const SOURCE_META = {
  web: { label: 'Web', colorClass: 'text-sky-400' },
  google_drive: { label: 'Google Drive', colorClass: 'text-amber-400' },
  notion: { label: 'Notion', colorClass: 'text-zinc-200' },
  slack: { label: 'Slack', colorClass: 'text-fuchsia-400' },
  github: { label: 'GitHub', colorClass: 'text-zinc-200' },
  pdf: { label: 'PDF', colorClass: 'text-rose-400' },
  word: { label: 'Document', colorClass: 'text-blue-400' },
  sheet: { label: 'Spreadsheet', colorClass: 'text-emerald-400' },
  slides: { label: 'Presentation', colorClass: 'text-orange-400' },
  file: { label: 'Workspace File', colorClass: 'text-[var(--theme-primary-04)]' },
};

export function getSourceMeta(sourceType = 'file') {
  return SOURCE_META[sourceType] || SOURCE_META.file;
}

export function formatSourceTitle(citation, fallbackIndex = 0) {
  if (!citation) return `Source ${fallbackIndex + 1}`;
  if (citation.document_title) return citation.document_title;
  if (citation.title) return citation.title;
  if (citation.source_url) {
    try {
      return new URL(citation.source_url).hostname.replace(/^www\./, '');
    } catch {
      return citation.source_url;
    }
  }
  return `Document ${String(citation.document_id || '').slice(0, 8) || fallbackIndex + 1}`;
}

export function formatSourceOrigin(citation) {
  if (!citation) return 'Workspace';
  if (citation.source_type === 'web' && citation.source_url) {
    try {
      return new URL(citation.source_url).hostname.replace(/^www\./, '');
    } catch {
      return 'Web';
    }
  }
  return getSourceMeta(citation.source_type).label;
}

export function formatRelativeTime(isoDate) {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

const PREVIEWABLE_LANGS = new Set(['html', 'htm', 'svg', 'mermaid']);

export function extractMarkdownArtifacts(messages = []) {
  const artifacts = [];
  const fenceRe = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;

  messages.forEach((msg) => {
    if (msg.role !== 'assistant' || !msg.content) return;
    let idx = 0;
    for (const match of msg.content.matchAll(fenceRe)) {
      const language = (match[1] || 'text').trim().toLowerCase();
      const code = (match[2] || '').trimEnd();
      if (
        code.split('\n').length < 3 &&
        code.length < 100 &&
        !PREVIEWABLE_LANGS.has(language)
      ) {
        continue;
      }
      idx += 1;
      artifacts.push({
        id: `${msg.id || 'msg'}-art-${idx}`,
        messageId: msg.id,
        artifactIndex: idx,
        language,
        isPreviewable: PREVIEWABLE_LANGS.has(language) || language === 'markdown' || language === 'md',
        isPython: language === 'python' || language === 'py',
        title: `${language.toUpperCase()} Output #${idx}`,
        code,
        lineCount: code.split('\n').length,
      });
    }
  });

  return artifacts;
}
