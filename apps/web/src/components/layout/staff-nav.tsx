import {
  Briefcase,
  CheckSquare,
  FileCheck2,
  LayoutDashboard,
  TrendingUp,
  Users,
} from "lucide-react";
import type { NavItem } from "@/components/layout/dashboard-shell";

export const STAFF_NAV: NavItem[] = [
  { label: "Overview", href: "/staff", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "My Customers", href: "/staff/customers", icon: <Users className="h-4 w-4" /> },
  { label: "Job Discovery", href: "/staff/jobs", icon: <Briefcase className="h-4 w-4" /> },
  { label: "Applications", href: "/staff/applications", icon: <FileCheck2 className="h-4 w-4" /> },
  { label: "Tasks", href: "/staff/tasks", icon: <CheckSquare className="h-4 w-4" /> },
  { label: "Performance", href: "/staff/performance", icon: <TrendingUp className="h-4 w-4" /> },
];
