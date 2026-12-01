import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  BarChart3,
  Building2,
  ClipboardCheck,
  FileSearch,
  GitBranch,
  LayoutDashboard,
  Lightbulb,
  MapPin,
  Network,
  RotateCcw,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PERMISSIONS, type Permission } from '@/app/permissions/permissions';

export interface NavItemConfig {
  label: string;
  path: string;
  icon: LucideIcon;
  permission: Permission;
}

export interface NavGroupConfig {
  groupLabel: string;
  items: NavItemConfig[];
}

export const NAVIGATION_GROUPS: NavGroupConfig[] = [
  {
    groupLabel: 'Overview',
    items: [
      {
        label: 'Dashboard',
        path: '/dashboard',
        icon: LayoutDashboard,
        permission: PERMISSIONS.VIEW_DASHBOARD,
      },
    ],
  },
  {
    groupLabel: 'Complaint Intelligence',
    items: [
      {
        label: 'All Complaints',
        path: '/complaints',
        icon: FileSearch,
        permission: PERMISSIONS.VIEW_COMPLAINTS,
      },
      {
        label: 'Complaint Clusters',
        path: '/clusters',
        icon: Network,
        permission: PERMISSIONS.VIEW_CLUSTERS,
      },
      {
        label: 'Root-Cause Intelligence',
        path: '/root-causes',
        icon: GitBranch,
        permission: PERMISSIONS.VIEW_HYPOTHESES,
      },
      {
        label: 'Geographic Intelligence',
        path: '/geographic',
        icon: MapPin,
        permission: PERMISSIONS.VIEW_GEOGRAPHIC,
      },
      {
        label: 'Resolution Quality & Repeat-Risk',
        path: '/resolution-quality',
        icon: RotateCcw,
        permission: PERMISSIONS.VIEW_RESOLUTION_QUALITY,
      },
    ],
  },
  {
    groupLabel: 'Prevention & Action',
    items: [
      {
        label: 'Intervention Tracker',
        path: '/interventions',
        icon: ClipboardCheck,
        permission: PERMISSIONS.VIEW_INTERVENTIONS,
      },
      {
        label: 'Recommendations',
        path: '/recommendations',
        icon: Lightbulb,
        permission: PERMISSIONS.VIEW_RECOMMENDATIONS,
      },
    ],
  },
  {
    groupLabel: 'Analytics',
    items: [
      {
        label: 'Analytics Overview',
        path: '/analytics',
        icon: BarChart3,
        permission: PERMISSIONS.VIEW_ANALYTICS,
      },
      {
        label: 'Department Performance',
        path: '/analytics/departments',
        icon: Building2,
        permission: PERMISSIONS.VIEW_DEPARTMENT_PERFORMANCE,
      },
      {
        label: 'Trend Analysis',
        path: '/analytics/trends',
        icon: TrendingUp,
        permission: PERMISSIONS.VIEW_TREND_ANALYSIS,
      },
    ],
  },
  {
    groupLabel: 'Administration',
    items: [
      {
        label: 'User Management',
        path: '/admin/users',
        icon: Users,
        permission: PERMISSIONS.MANAGE_USERS,
      },
      {
        label: 'Department Management',
        path: '/admin/departments',
        icon: ShieldCheck,
        permission: PERMISSIONS.MANAGE_DEPARTMENTS,
      },
      {
        label: 'System Activity / Audit Log',
        path: '/admin/audit-logs',
        icon: Activity,
        permission: PERMISSIONS.VIEW_AUDIT_LOGS,
      },
      {
        label: 'System Settings',
        path: '/admin/settings',
        icon: Settings,
        permission: PERMISSIONS.MANAGE_SETTINGS,
      },
    ],
  },
];
