import {
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  FileText,
  LayoutDashboard,
  Settings,
  UserCheck,
  UserCog,
} from "lucide-react";
import type { NavItem } from "@/components/layout/dashboard-shell";

export const CUSTOMER_NAV: NavItem[] = [
  { label: "Overview", href: "/customer", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "My Applications", href: "/customer/applications", icon: <FileText className="h-4 w-4" /> },
  { label: "Approvals", href: "/customer/approvals", icon: <CheckCircle2 className="h-4 w-4" /> },
  { label: "Interviews", href: "/customer/interviews", icon: <CalendarCheck className="h-4 w-4" /> },
  { label: "My Executive", href: "/customer/executive", icon: <UserCheck className="h-4 w-4" /> },
  { label: "Profile & Resume", href: "/customer/profile", icon: <UserCog className="h-4 w-4" /> },
  { label: "Subscription & Payments", href: "/customer/subscription", icon: <CreditCard className="h-4 w-4" /> },
  { label: "Controls & DPDP", href: "/customer/settings", icon: <Settings className="h-4 w-4" /> },
];
