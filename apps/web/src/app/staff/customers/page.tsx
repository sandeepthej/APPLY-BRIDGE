"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { STAFF_NAV } from "@/components/layout/staff-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface AssignedCustomer {
  id: string;
  customer_code: string;
  full_name: string;
  location: string | null;
  current_title: string | null;
  status: string;
}

export default function StaffCustomersPage() {
  const { data = [] } = useQuery({
    queryKey: ["staff-customers"],
    queryFn: () => apiFetch<AssignedCustomer[]>("/api/v1/staff/customers"),
  });

  return (
    <DashboardShell roleLabel="Job Application Executive" navItems={STAFF_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">My Assigned Customers</h1>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white divide-y divide-[#E5E9F0]">
          {data.length === 0 ? (
            <p className="p-6 text-sm text-[#6B7280]">No customers currently assigned to you.</p>
          ) : data.map((c) => (
            <Link key={c.id} href={`/staff/customers/${c.id}`} className="flex items-center justify-between p-4 hover:bg-[#F6F8FB]">
              <div>
                <p className="font-medium text-[#0B1F3A]">{c.full_name} ({c.customer_code})</p>
                <p className="text-xs text-[#6B7280]">{c.current_title || "—"} · {c.location || "—"}</p>
              </div>
              <StatusBadge label={c.status} variant={c.status === "Active" ? "verified" : "pending"} />
            </Link>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
