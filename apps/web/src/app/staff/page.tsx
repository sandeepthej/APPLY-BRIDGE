"use client";

import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { STAFF_NAV } from "@/components/layout/staff-nav";
import { apiFetch } from "@/lib/api";

interface StaffOverview {
  staff_code: string;
  assigned_customers: number;
  verified_today: number;
  pending_verification: number;
  open_tasks: number;
  max_capacity: number;
}

export default function StaffDashboardPage() {
  const { data } = useQuery({
    queryKey: ["staff-overview"],
    queryFn: () => apiFetch<StaffOverview>("/api/v1/staff/overview"),
  });

  return (
    <DashboardShell roleLabel="Job Application Executive" navItems={STAFF_NAV}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#0B1F3A]">Staff Workspace</h1>
          <p className="text-sm text-[#6B7280]">
            {data ? `Executive ${data.staff_code}` : "Loading workspace..."}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Assigned Customers", value: data ? `${data.assigned_customers} / ${data.max_capacity}` : "—" },
            { label: "Verified Today", value: data?.verified_today ?? "—" },
            { label: "Pending Verification", value: data?.pending_verification ?? "—" },
            { label: "Open Tasks", value: data?.open_tasks ?? "—" },
          ].map((c) => (
            <div key={c.label} className="rounded-[12px] border border-[#E5E9F0] bg-white p-5">
              <p className="text-xs font-medium text-[#6B7280]">{c.label}</p>
              <p className="mt-2 text-2xl font-semibold text-[#0B1F3A]">{c.value}</p>
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
