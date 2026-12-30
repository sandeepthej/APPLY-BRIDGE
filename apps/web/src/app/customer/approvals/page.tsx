"use client";

import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV } from "@/components/layout/customer-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface ApprovalItem {
  id: string;
  company_name: string;
  role_title: string;
  declaration_summary: string;
  status: string;
}

export default function CustomerApprovalsPage() {
  const { data = [], refetch } = useQuery({
    queryKey: ["customer-approvals"],
    queryFn: () => apiFetch<ApprovalItem[]>("/api/v1/customer/approvals"),
  });

  async function respond(id: string, decision: "approved" | "declined") {
    await apiFetch(`/api/v1/customer/approvals/${id}/respond`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    });
    refetch();
  }

  return (
    <DashboardShell roleLabel="Customer" navItems={CUSTOMER_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Pending Approvals</h1>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white divide-y divide-[#E5E9F0]">
          {data.length === 0 ? <p className="p-6 text-sm text-[#6B7280]">No approvals required.</p> : data.map((ap) => (
            <div key={ap.id} className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
              <div>
                <p className="font-medium">{ap.role_title} — {ap.company_name}</p>
                <p className="text-xs text-[#6B7280]">{ap.declaration_summary}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={ap.status} variant={ap.status === "approved" ? "verified" : ap.status === "declined" ? "failed" : "pending"} />
                {ap.status === "pending" && (
                  <>
                    <button onClick={() => respond(ap.id, "approved")} className="rounded bg-[#15803D] px-3 py-1 text-xs text-white">Approve</button>
                    <button onClick={() => respond(ap.id, "declined")} className="rounded bg-[#B91C1C] px-3 py-1 text-xs text-white">Decline</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
