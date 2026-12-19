import {
  FileText,
  FolderGit2,
  Globe2,
  HardDrive,
  MessageSquare,
  StickyNote,
} from 'lucide-react';

export const CONNECTOR_CATALOG = [
  {
    type: 'web_url',
    title: 'Web Scraper',
    category: 'Web & Documentation',
    description: 'Index websites, help centers, API documentation, and public wikis cleanly.',
    icon: Globe2,
    iconColor: 'text-sky-400',
    badge: 'No Auth Needed',
    mode: 'connector',
  },
  {
    type: 'google_drive',
    title: 'Google Drive',
    category: 'Cloud Storage & Files',
    description: 'Sync Google Docs, Sheets, Slides, and PDFs across shared Drive folders.',
    icon: HardDrive,
    iconColor: 'text-amber-400',
    badge: 'Scheduled Sync',
    mode: 'connector',
  },
  {
    type: 'notion',
    title: 'Notion',
    category: 'Knowledge & Wikis',
    description: 'Sync Notion databases, team wikis, SOPs, and nested markdown pages.',
    icon: StickyNote,
    iconColor: 'text-zinc-200',
    badge: 'Scheduled Sync',
    mode: 'connector',
  },
  {
    type: 'github',
    title: 'GitHub',
    category: 'Engineering & Code',
    description: 'Index repository docs, READMEs, RFCs, and Markdown specs on a schedule.',
    icon: FolderGit2,
    iconColor: 'text-violet-400',
    badge: 'Scheduled Sync',
    mode: 'connector',
  },
  {
    type: 'slack',
    title: 'Slack',
    category: 'Messaging & Teams',
    description: 'Index workspace channel discussions, announcements, and incident threads.',
    icon: MessageSquare,
    iconColor: 'text-fuchsia-400',
    badge: 'Scheduled Sync',
    mode: 'connector',
  },
  {
    type: 'file_upload',
    title: 'Local Files',
    category: 'Cloud Storage & Files',
    description: 'Upload PDFs, Word (.docx), PowerPoint (.pptx), CSV, and Excel workbooks directly.',
    icon: FileText,
    iconColor: 'text-emerald-400',
    badge: 'Instant MinIO',
    mode: 'files',
  },
];

export function getConnectorCatalogMeta(connectorType) {
  return (
    CONNECTOR_CATALOG.find((c) => c.type === connectorType) || {
      type: connectorType,
      title: connectorType,
      category: 'External Connector',
      description: 'External enterprise data source.',
      icon: Globe2,
      iconColor: 'text-zinc-300',
      badge: 'Connector',
      mode: 'connector',
    }
  );
}
