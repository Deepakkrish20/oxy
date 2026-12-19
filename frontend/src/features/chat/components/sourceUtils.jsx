import {
  FileSpreadsheet,
  FileText,
  FolderGit2,
  Globe2,
  HardDrive,
  MessageSquare,
  Presentation,
  StickyNote,
} from 'lucide-react';
import { getSourceMeta } from '@/features/chat/components/sourceFormatters';

export function SourceTypeIcon({ sourceType = 'file', className = 'h-3.5 w-3.5' }) {
  const meta = getSourceMeta(sourceType);
  const combined = `${className} ${meta.colorClass}`.trim();

  switch (sourceType) {
    case 'web':
      return <Globe2 className={combined} />;
    case 'google_drive':
      return <HardDrive className={combined} />;
    case 'notion':
      return <StickyNote className={combined} />;
    case 'slack':
      return <MessageSquare className={combined} />;
    case 'github':
      return <FolderGit2 className={combined} />;
    case 'sheet':
      return <FileSpreadsheet className={combined} />;
    case 'slides':
      return <Presentation className={combined} />;
    case 'pdf':
    case 'word':
    default:
      return <FileText className={combined} />;
  }
}
