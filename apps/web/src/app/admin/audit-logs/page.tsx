"use client";

import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { apiFetch } from "@/lib/api";

interface AuditRow {
  id: string;
  actor_role: string | null;
  action: string;
  target_entity: string;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const { data = [] } = useQuery({
    queryKey: ["admin-audit-logs"],
    queryFn: () => apiFetch<AuditRow[]>("/api/v1/admin/audit-logs"),
  });

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Audit Logs</h1>
        <div className="overflow-x-auto rounded-[12px] border border-[#E5E9F0] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E9F0] bg-[#F6F8FB] font-semibold text-[#6B7280]">
              <tr>
                <th className="px-4 py-3">Timestamp (IST)</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {data.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 text-[#6B7280]">{new Date(l.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</td>
                  <td className="px-4 py-3 font-medium">{l.actor_role || "system"}</td>
                  <td className="px-4 py-3">{l.action}</td>
                  <td className="px-4 py-3 text-[#6B7280]">{l.target_entity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
