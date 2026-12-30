import {
  Briefcase,
  CalendarCheck,
  CreditCard,
  FileCheck2,
  Globe,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  UserCheck,
  Users,
} from "lucide-react";
import type { NavItem } from "@/components/layout/dashboard-shell";

export const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Customers", href: "/admin/customers", icon: <Users className="h-4 w-4" /> },
  { label: "Assignments", href: "/admin/assignments", icon: <UserCheck className="h-4 w-4" /> },
  { label: "Staff", href: "/admin/staff", icon: <Briefcase className="h-4 w-4" /> },
  { label: "Applications", href: "/admin/applications", icon: <FileCheck2 className="h-4 w-4" /> },
  { label: "Interviews", href: "/admin/interviews", icon: <CalendarCheck className="h-4 w-4" /> },
  { label: "Billing", href: "/admin/billing", icon: <CreditCard className="h-4 w-4" /> },
  { label: "Job Sources", href: "/admin/job-sources", icon: <Globe className="h-4 w-4" /> },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: <ShieldAlert className="h-4 w-4" /> },
  { label: "Settings", href: "/admin/settings", icon: <Settings className="h-4 w-4" /> },
];
