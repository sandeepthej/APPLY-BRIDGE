"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface AdminAppRow {
  id: string;
  customer_name: string;
  staff_name: string;
  company_name: string;
  role_title: string;
  status: string;
  verification_status: string | null;
  reference_number: string | null;
}

export default function AdminApplicationsPage() {
  const [selected, setSelected] = useState<string[]>([]);
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});

  const { data = [], refetch } = useQuery({
    queryKey: ["admin-applications"],
    queryFn: () => apiFetch<AdminAppRow[]>("/api/v1/admin/applications"),
  });

  async function verify(appId: string) {
    await apiFetch(`/api/v1/admin/applications/${appId}/proof/verify`, { method: "POST" });
    refetch();
  }

  async function reject(appId: string) {
    const reason = rejectReason[appId] || "Insufficient proof evidence";
    await apiFetch(`/api/v1/admin/applications/${appId}/proof/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    refetch();
  }

  async function bulkVerify() {
    if (selected.length === 0) return;
    await apiFetch("/api/v1/admin/applications/proofs/bulk-verify", {
      method: "POST",
      body: JSON.stringify({ application_ids: selected }),
    });
    setSelected([]);
    refetch();
  }

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-[#0B1F3A]">Applications & Proof Verification</h1>
          {selected.length > 0 && (
            <button onClick={bulkVerify} className="rounded-[10px] bg-[#15803D] px-4 py-2 text-xs font-medium text-white">
              Bulk Verify ({selected.length})
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-[12px] border border-[#E5E9F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E9F0] bg-[#F6F8FB] text-xs font-semibold text-[#6B7280]">
              <tr>
                <th className="px-3 py-3">Sel</th>
                <th className="px-4 py-3">Customer / Role</th>
                <th className="px-4 py-3">Executive</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Proof</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {data.length === 0 ? (
                <tr><td colSpan={6} className="p-6 text-center text-[#6B7280]">No applications recorded yet.</td></tr>
              ) : data.map((a) => (
                <tr key={a.id}>
                  <td className="px-3 py-3">
                    {a.verification_status === "pending" && (
                      <input
                        type="checkbox"
                        checked={selected.includes(a.id)}
                        onChange={(e) => setSelected(e.target.checked ? [...selected, a.id] : selected.filter((x) => x !== a.id))}
                      />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{a.role_title} — {a.company_name}</p>
                    <p className="text-xs text-[#6B7280]">{a.customer_name}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{a.staff_name}</td>
                  <td className="px-4 py-3"><StatusBadge label={a.status} variant={a.status === "Verified" ? "verified" : a.status === "Failed" ? "failed" : "pending"} /></td>
                  <td className="px-4 py-3 text-xs">{a.verification_status || "No proof"} {a.reference_number ? `(${a.reference_number})` : ""}</td>
                  <td className="px-4 py-3">
                    {a.verification_status === "pending" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => verify(a.id)} className="rounded bg-[#15803D] px-2.5 py-1 text-xs text-white">Verify</button>
                        <input
                          placeholder="Reject reason"
                          value={rejectReason[a.id] || ""}
                          onChange={(e) => setRejectReason({ ...rejectReason, [a.id]: e.target.value })}
                          className="h-7 w-28 rounded border border-[#E5E9F0] px-2 text-xs"
                        />
                        <button onClick={() => reject(a.id)} className="rounded bg-[#B91C1C] px-2.5 py-1 text-xs text-white">Reject</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
