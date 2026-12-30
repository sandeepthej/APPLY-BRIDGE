"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { apiFetch } from "@/lib/api";

interface UnassignedCustomer {
  id: string;
  customer_code: string;
  full_name: string;
  email: string;
  location: string | null;
}
interface StaffItem {
  id: string;
  staff_code: string;
  full_name: string;
  current_workload: number;
  max_capacity: number;
  status: string;
}

export default function AdminAssignmentsPage() {
  const [selectedStaff, setSelectedStaff] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const { data: queue = [], refetch } = useQuery({
    queryKey: ["admin-unassigned"],
    queryFn: () => apiFetch<UnassignedCustomer[]>("/api/v1/admin/assignments/unassigned"),
  });
  const { data: staffList = [] } = useQuery({
    queryKey: ["admin-staff"],
    queryFn: () => apiFetch<StaffItem[]>("/api/v1/admin/staff"),
  });

  async function assign(customerId: string) {
    const staffId = selectedStaff[customerId];
    if (!staffId) return;
    await apiFetch("/api/v1/admin/assignments", {
      method: "POST",
      body: JSON.stringify({ customer_id: customerId, staff_id: staffId }),
    });
    setMsg("Customer assigned and notified.");
    refetch();
  }

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Unassigned Queue & Assignments</h1>
        {msg && <div className="rounded-[10px] border border-[#BBF7D0] bg-[#DCFCE7] p-3 text-xs text-[#15803D]">{msg}</div>}
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white">
          {queue.length === 0 ? (
            <p className="p-6 text-sm text-[#6B7280]">No customers currently in the Unassigned queue.</p>
          ) : (
            <div className="divide-y divide-[#E5E9F0]">
              {queue.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div>
                    <p className="font-medium text-[#111827]">{c.full_name} ({c.customer_code})</p>
                    <p className="text-xs text-[#6B7280]">{c.email} · {c.location || "No location"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedStaff[c.id] || ""}
                      onChange={(e) => setSelectedStaff({ ...selectedStaff, [c.id]: e.target.value })}
                      className="h-9 rounded-[10px] border border-[#E5E9F0] px-2 text-xs"
                    >
                      <option value="">Select executive...</option>
                      {staffList.filter((s) => s.status === "active").map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.full_name} ({s.current_workload}/{s.max_capacity})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => assign(c.id)}
                      className="h-9 rounded-[10px] bg-[#0B1F3A] px-3 text-xs font-medium text-white"
                    >
                      Assign
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
