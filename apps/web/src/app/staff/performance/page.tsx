"use client";

import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { STAFF_NAV } from "@/components/layout/staff-nav";
import { apiFetch } from "@/lib/api";

export default function StaffPerformancePage() {
  const { data } = useQuery({
    queryKey: ["staff-overview"],
    queryFn: () => apiFetch<{ verified_today: number; pending_verification: number; assigned_customers: number }>("/api/v1/staff/overview"),
  });

  return (
    <DashboardShell roleLabel="Job Application Executive" navItems={STAFF_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">My Performance (Own Numbers Only)</h1>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-5">
            <p className="text-xs text-[#6B7280]">Assigned Customers</p>
            <p className="mt-2 text-2xl font-semibold text-[#0B1F3A]">{data?.assigned_customers ?? "—"}</p>
          </div>
          <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-5">
            <p className="text-xs text-[#6B7280]">Verified Today</p>
            <p className="mt-2 text-2xl font-semibold text-[#15803D]">{data?.verified_today ?? "—"}</p>
          </div>
          <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-5">
            <p className="text-xs text-[#6B7280]">Pending Verification</p>
            <p className="mt-2 text-2xl font-semibold text-[#C2410C]">{data?.pending_verification ?? "—"}</p>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
