"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { STAFF_NAV } from "@/components/layout/staff-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";

interface StaffApp {
  id: string;
  customer_name: string;
  company_name: string;
  role_title: string;
  status: string;
  verification_status: string | null;
}

export default function StaffApplicationsPage() {
  const [refInput, setRefInput] = useState<Record<string, string>>({});
  const { data = [], refetch } = useQuery({
    queryKey: ["staff-applications"],
    queryFn: () => apiFetch<StaffApp[]>("/api/v1/staff/applications"),
  });

  async function submitWithProof(appId: string) {
    const ref = refInput[appId];
    if (!ref) return;
    const fd = new FormData();
    fd.append("submission_method", "Official Careers Page");
    fd.append("reference_number", ref);
    const token = await getAccessToken();
    await fetch(`${API_BASE_URL}/api/v1/staff/applications/${appId}/submit`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    refetch();
  }

  return (
    <DashboardShell roleLabel="Job Application Executive" navItems={STAFF_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Applications & Proof Upload</h1>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white divide-y divide-[#E5E9F0]">
          {data.length === 0 ? (
            <p className="p-6 text-sm text-[#6B7280]">No applications created yet.</p>
          ) : data.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
              <div>
                <p className="font-medium">{a.role_title} — {a.company_name}</p>
                <p className="text-xs text-[#6B7280]">Customer: {a.customer_name}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={a.status} variant={a.status === "Verified" ? "verified" : "pending"} />
                {(a.status === "Prepared" || a.status === "Approved") && (
                  <>
                    <input
                      placeholder="Confirmation Ref #"
                      value={refInput[a.id] || ""}
                      onChange={(e) => setRefInput({ ...refInput, [a.id]: e.target.value })}
                      className="h-8 rounded border border-[#E5E9F0] px-2 text-xs"
                    />
                    <button onClick={() => submitWithProof(a.id)} className="h-8 rounded bg-[#0B1F3A] px-3 text-xs text-white">
                      Submit + Proof
                    </button>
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
