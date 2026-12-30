"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV } from "@/components/layout/customer-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface CustomerApp {
  id: string;
  company_name: string;
  role_title: string;
  location: string;
  status: string;
  executive_name: string;
  has_proof: boolean;
}

export default function CustomerApplicationsPage() {
  const [proofData, setProofData] = useState<Record<string, unknown> | null>(null);
  const { data = [] } = useQuery({
    queryKey: ["customer-applications"],
    queryFn: () => apiFetch<CustomerApp[]>("/api/v1/customer/applications"),
  });

  async function viewProof(appId: string) {
    const res = await apiFetch<Record<string, unknown>>(`/api/v1/customer/applications/${appId}/proof`);
    setProofData(res);
  }

  return (
    <DashboardShell roleLabel="Customer" navItems={CUSTOMER_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">My Applications</h1>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white divide-y divide-[#E5E9F0]">
          {data.length === 0 ? (
            <p className="p-6 text-sm text-[#6B7280]">No applications recorded yet.</p>
          ) : data.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
              <div>
                <p className="font-medium">{a.role_title} — {a.company_name}</p>
                <p className="text-xs text-[#6B7280]">{a.location || "—"} · Executive: {a.executive_name}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={a.status} variant={a.status === "Verified" ? "verified" : a.status === "Failed" ? "failed" : "pending"} />
                {a.has_proof && (
                  <button onClick={() => viewProof(a.id)} className="rounded-[8px] border border-[#E5E9F0] px-2.5 py-1 text-xs font-medium">
                    View Proof
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {proofData && (
          <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6">
            <div className="flex justify-between">
              <h2 className="font-semibold text-[#0B1F3A]">Submission Evidence</h2>
              <button onClick={() => setProofData(null)} className="text-xs text-[#6B7280]">Close</button>
            </div>
            <pre className="mt-3 overflow-x-auto text-xs">{JSON.stringify(proofData, null, 2)}</pre>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
