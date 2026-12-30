"use client";

import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface InterviewRow {
  id: string;
  customer_name: string;
  company_name: string;
  role_title: string;
  status: string;
  scheduled_at: string | null;
}

export default function AdminInterviewsPage() {
  const { data = [] } = useQuery({
    queryKey: ["admin-interviews"],
    queryFn: () => apiFetch<InterviewRow[]>("/api/v1/admin/interviews"),
  });

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Interviews & Recruiter Responses</h1>
        <div className="overflow-x-auto rounded-[12px] border border-[#E5E9F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E9F0] bg-[#F6F8FB] text-xs font-semibold text-[#6B7280]">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Company & Role</th>
                <th className="px-4 py-3">Scheduled</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {data.length === 0 ? (
                <tr><td colSpan={4} className="p-6 text-center text-[#6B7280]">No recruiter responses or interviews recorded yet.</td></tr>
              ) : data.map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-3 font-medium">{i.customer_name}</td>
                  <td className="px-4 py-3">{i.role_title} — {i.company_name}</td>
                  <td className="px-4 py-3 text-xs text-[#6B7280]">{i.scheduled_at ? new Date(i.scheduled_at).toLocaleString("en-IN") : "Not scheduled"}</td>
                  <td className="px-4 py-3"><StatusBadge label={i.status} variant={i.status === "Selected" ? "verified" : "progress"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
