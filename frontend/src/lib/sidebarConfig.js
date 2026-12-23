import {
  Activity,
  BarChart3,
  Blocks,
  Bot,
  Cpu,
  Database,
  FileSearch,
  Files,
  FolderKanban,
  Gauge,
  Globe,
  HardDrive,
  History,
  Image as ImageIcon,
  KeyRound,
  Link2,
  MessageSquare,
  Palette,
  PieChart,
  Plug,
  Server,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Terminal,
  User,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export const SIDEBAR_WINDOWS = ['chat', 'agents', 'scheduled', 'customize', 'settings', 'admin'];

export const WINDOW_HOME_ROUTES = {
  chat: ROUTES.CHAT,
  agents: ROUTES.AGENTS,
  scheduled: ROUTES.SCHEDULED,
  customize: ROUTES.CUSTOMIZE_SKILLS,
  settings: ROUTES.SETTINGS_ACCOUNT,
  admin: ROUTES.ADMIN_AI_PROVIDERS,
};

function isUnder(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function getSidebarWindow(pathname) {
  if (!pathname) return 'chat';
  if (isUnder(pathname, '/admin')) return 'admin';
  if (isUnder(pathname, ROUTES.AGENTS)) return 'agents';
  if (isUnder(pathname, ROUTES.SCHEDULED)) return 'scheduled';
  if (isUnder(pathname, '/customize')) return 'customize';
  if (isUnder(pathname, '/settings')) return 'settings';
  return 'chat';
}

export const CUSTOMIZE_SIDEBAR_TABS = [
  { id: 'skills', label: 'Skills', to: ROUTES.CUSTOMIZE_SKILLS, icon: Blocks },
  { id: 'integrations', label: 'Integrations', to: ROUTES.CUSTOMIZE_INTEGRATIONS, icon: Link2 },
  { id: 'plugins', label: 'Plugins', to: ROUTES.CUSTOMIZE_PLUGINS, icon: Plug },
];

export const SETTINGS_SIDEBAR_TABS = [
  { id: 'account', label: 'Account', to: ROUTES.SETTINGS_ACCOUNT, icon: User },
  { id: 'appearance', label: 'Appearance', to: ROUTES.SETTINGS_APPEARANCE, icon: Sun },
  {
    id: 'chat-preferences',
    label: 'Chat Preferences',
    to: ROUTES.SETTINGS_CHAT,
    icon: MessageSquare,
  },
  {
    id: 'third-party-access',
    label: 'API & Access',
    to: ROUTES.SETTINGS_ACCESS,
    icon: KeyRound,
  },
  { id: 'usage', label: 'Usage', to: ROUTES.SETTINGS_USAGE, icon: BarChart3 },
];

export const ADMIN_SIDEBAR_SECTIONS = [
  {
    id: 'core',
    title: null,
    items: [
      { id: 'aiProviders', label: 'AI Providers', to: ROUTES.ADMIN_AI_PROVIDERS, icon: Server },
      { id: 'defaultModels', label: 'Default Models', to: ROUTES.ADMIN_DEFAULT_MODELS, icon: Cpu },
      {
        id: 'chatPreferences',
        label: 'Chat Preferences',
        to: ROUTES.ADMIN_CHAT_PREFERENCES,
        icon: MessageSquare,
      },
      { id: 'webSearch', label: 'Web Search', to: ROUTES.ADMIN_WEB_SEARCH, icon: Globe },
      {
        id: 'imageGeneration',
        label: 'Image Generation',
        to: ROUTES.ADMIN_IMAGE_GENERATION,
        icon: ImageIcon,
      },
      {
        id: 'rbacOverview',
        label: 'Workspace RBAC',
        to: ROUTES.ADMIN,
        icon: ShieldCheck,
        exact: true,
      },
    ],
  },
  {
    id: 'agentsAndPlugins',
    title: 'Agents & Plugins',
    items: [
      { id: 'adminAgents', label: 'Agents', to: ROUTES.ADMIN_AGENTS, icon: Bot },
      { id: 'adminSkills', label: 'Skills', to: ROUTES.ADMIN_SKILLS, icon: Sparkles },
      {
        id: 'adminIntegrations',
        label: 'Integrations',
        to: ROUTES.ADMIN_INTEGRATIONS,
        icon: Plug,
      },
    ],
  },
  {
    id: 'documentsAndKnowledge',
    title: 'Documents & Knowledge',
    items: [
      { id: 'connectors', label: 'Connectors', to: ROUTES.ADMIN_CONNECTORS, icon: Link2 },
      {
        id: 'indexingStatus',
        label: 'Indexing Status',
        to: ROUTES.ADMIN_INDEXING_STATUS,
        icon: Gauge,
      },
      {
        id: 'documentSets',
        label: 'Document Sets',
        to: ROUTES.ADMIN_DOCUMENT_SETS,
        icon: Files,
      },
      {
        id: 'documentExplorer',
        label: 'Document Explorer',
        to: ROUTES.ADMIN_DOCUMENT_EXPLORER,
        icon: FileSearch,
      },
      {
        id: 'indexSettings',
        label: 'Index Settings',
        to: ROUTES.ADMIN_INDEX_SETTINGS,
        icon: Database,
      },
    ],
  },
  {
    id: 'permissions',
    title: 'Permissions',
    items: [
      { id: 'users', label: 'Users', to: ROUTES.ADMIN_USERS, icon: User },
      { id: 'groups', label: 'Groups', to: ROUTES.ADMIN_GROUPS, icon: Users },
      {
        id: 'serviceAccounts',
        label: 'Service Accounts',
        to: ROUTES.ADMIN_SERVICE_ACCOUNTS,
        icon: UserCog,
      },
    ],
  },
  {
    id: 'organization',
    title: 'Organization',
    items: [
      {
        id: 'theme',
        label: 'Appearance & Theming',
        to: ROUTES.ADMIN_THEME,
        icon: Palette,
      },
      {
        id: 'security',
        label: 'Security & Hardening',
        to: ROUTES.ADMIN_SECURITY,
        icon: Shield,
      },
      { id: 'auditLogs', label: 'Audit Logs', to: ROUTES.ADMIN_AUDIT_LOGS, icon: History },
    ],
  },
  {
    id: 'usage',
    title: 'Usage',
    items: [
      { id: 'usage', label: 'Usage', to: ROUTES.ADMIN_USAGE, icon: PieChart },
      {
        id: 'spendingLimits',
        label: 'Spending Limits',
        to: ROUTES.ADMIN_SPENDING_LIMITS,
        icon: Wallet,
      },
      {
        id: 'serviceStatus',
        label: 'Service Status',
        to: ROUTES.ADMIN_SERVICE_STATUS,
        icon: HardDrive,
      },
      {
        id: 'sandbox',
        label: 'Python Sandbox',
        to: ROUTES.ADMIN_SANDBOX,
        icon: Terminal,
      },
    ],
  },
];

export const ROUTE_TITLES = {
  [ROUTES.OVERVIEW]: { windowLabel: 'Workspace', title: 'Overview' },
  [ROUTES.CHAT]: { windowLabel: 'Chats', title: 'AI Chat' },
  [ROUTES.DOCUMENTS]: { windowLabel: 'Workspace', title: 'Documents' },
  [ROUTES.KNOWLEDGE_BASE]: { windowLabel: 'Workspace', title: 'Knowledge Base' },
  [ROUTES.AGENTS]: { windowLabel: 'Agents', title: 'Agents Studio' },
  [ROUTES.SCHEDULED]: { windowLabel: 'Scheduled', title: 'Scheduled Automations' },
  [ROUTES.CUSTOMIZE_SKILLS]: { windowLabel: 'Customize', title: 'Skills' },
  [ROUTES.CUSTOMIZE_INTEGRATIONS]: { windowLabel: 'Customize', title: 'Integrations' },
  [ROUTES.CUSTOMIZE_PLUGINS]: { windowLabel: 'Customize', title: 'Plugins' },
  [ROUTES.SETTINGS_ACCOUNT]: { windowLabel: 'Settings', title: 'Account' },
  [ROUTES.SETTINGS_APPEARANCE]: { windowLabel: 'Settings', title: 'Appearance' },
  [ROUTES.SETTINGS_CHAT]: { windowLabel: 'Settings', title: 'Chat Preferences' },
  [ROUTES.SETTINGS_ACCESS]: { windowLabel: 'Settings', title: 'API & Access' },
  [ROUTES.SETTINGS_USAGE]: { windowLabel: 'Settings', title: 'Usage' },
  [ROUTES.ADMIN]: { windowLabel: 'Admin Panel', title: 'Workspace RBAC' },
  [ROUTES.ADMIN_AI_PROVIDERS]: { windowLabel: 'Admin Panel', title: 'AI Providers' },
  [ROUTES.ADMIN_DEFAULT_MODELS]: { windowLabel: 'Admin Panel', title: 'Default Models' },
  [ROUTES.ADMIN_WEB_SEARCH]: { windowLabel: 'Admin Panel', title: 'Web Search' },
  [ROUTES.ADMIN_IMAGE_GENERATION]: { windowLabel: 'Admin Panel', title: 'Image Generation' },
  [ROUTES.ADMIN_CHAT_PREFERENCES]: { windowLabel: 'Admin Panel', title: 'Chat Preferences' },
  [ROUTES.ADMIN_AGENTS]: { windowLabel: 'Admin Panel', title: 'Manage Agents' },
  [ROUTES.ADMIN_SKILLS]: { windowLabel: 'Admin Panel', title: 'Organization Skills' },
  [ROUTES.ADMIN_INTEGRATIONS]: { windowLabel: 'Admin Panel', title: 'Integrations' },
  [ROUTES.ADMIN_CONNECTORS]: { windowLabel: 'Admin Panel', title: 'Connectors' },
  [ROUTES.ADMIN_INDEXING_STATUS]: { windowLabel: 'Admin Panel', title: 'Indexing Status' },
  [ROUTES.ADMIN_DOCUMENT_SETS]: { windowLabel: 'Admin Panel', title: 'Document Sets' },
  [ROUTES.ADMIN_DOCUMENT_EXPLORER]: { windowLabel: 'Admin Panel', title: 'Document Explorer' },
  [ROUTES.ADMIN_INDEX_SETTINGS]: { windowLabel: 'Admin Panel', title: 'Index Settings' },
  [ROUTES.ADMIN_USERS]: { windowLabel: 'Admin Panel', title: 'Users & Requests' },
  [ROUTES.ADMIN_GROUPS]: { windowLabel: 'Admin Panel', title: 'Groups' },
  [ROUTES.ADMIN_SERVICE_ACCOUNTS]: { windowLabel: 'Admin Panel', title: 'Service Accounts' },
  [ROUTES.ADMIN_THEME]: { windowLabel: 'Admin Panel', title: 'Appearance & Theming' },
  [ROUTES.ADMIN_SECURITY]: { windowLabel: 'Admin Panel', title: 'Security & Hardening' },
  [ROUTES.ADMIN_AUDIT_LOGS]: { windowLabel: 'Admin Panel', title: 'Audit Logs' },
  [ROUTES.ADMIN_USAGE]: { windowLabel: 'Admin Panel', title: 'Workspace Usage' },
  [ROUTES.ADMIN_SPENDING_LIMITS]: { windowLabel: 'Admin Panel', title: 'Spending Limits' },
  [ROUTES.ADMIN_SERVICE_STATUS]: { windowLabel: 'Admin Panel', title: 'Service Status' },
  [ROUTES.ADMIN_SANDBOX]: { windowLabel: 'Admin Panel', title: 'Python Sandbox' },
};

export const WORKSPACE_NAV_SHORTCUTS = [
  { id: 'nav-overview', label: 'Go to Overview', to: ROUTES.OVERVIEW, icon: Activity },
  { id: 'nav-documents', label: 'Go to Documents', to: ROUTES.DOCUMENTS, icon: Files },
  { id: 'nav-kb', label: 'Go to Knowledge Base', to: ROUTES.KNOWLEDGE_BASE, icon: Database },
  { id: 'nav-agents', label: 'Go to Agents Studio', to: ROUTES.AGENTS, icon: Bot },
  {
    id: 'nav-scheduled',
    label: 'Go to Scheduled Automations',
    to: ROUTES.SCHEDULED,
    icon: FolderKanban,
  },
  {
    id: 'nav-customize',
    label: 'Go to Customize & Skills',
    to: ROUTES.CUSTOMIZE_SKILLS,
    icon: SlidersHorizontal,
  },
  { id: 'nav-admin', label: 'Go to Admin Panel', to: ROUTES.ADMIN_AI_PROVIDERS, icon: ShieldCheck },
  { id: 'nav-settings', label: 'Go to User Settings', to: ROUTES.SETTINGS_ACCOUNT, icon: User },
];
