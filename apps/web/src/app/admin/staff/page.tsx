"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface StaffItem {
  id: string;
  staff_code: string;
  full_name: string;
  email: string;
  max_capacity: number;
  current_workload: number;
  verified_submissions: number;
  status: string;
}

export default function AdminStaffPage() {
  const [invite, setInvite] = useState({ email: "", full_name: "", max_capacity: "15" });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data = [], refetch } = useQuery({
    queryKey: ["admin-staff"],
    queryFn: () => apiFetch<StaffItem[]>("/api/v1/admin/staff"),
  });

  async function onInvite(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    try {
      await apiFetch("/api/v1/admin/staff/invite", {
        method: "POST",
        body: JSON.stringify({ ...invite, max_capacity: Number(invite.max_capacity) }),
      });
      setFeedback("Staff invitation sent. Status will remain Pending until accepted.");
      setInvite({ email: "", full_name: "", max_capacity: "15" });
      refetch();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Invite failed.");
    }
  }

  async function removeStaff(s: StaffItem) {
    setFeedback(null);
    setErrorMsg(null);
    if (!window.confirm(`Remove staff member ${s.full_name} (${s.staff_code})?`)) return;
    try {
      await apiFetch(`/api/v1/admin/staff/${s.id}`, { method: "DELETE" });
      setFeedback(`Removed ${s.full_name} (${s.staff_code}).`);
      refetch();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not remove staff.");
    }
  }

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Staff Management</h1>

        <form onSubmit={onInvite} className="grid gap-3 rounded-[12px] border border-[#E5E9F0] bg-white p-5 sm:grid-cols-4">
          <input required placeholder="Full name" value={invite.full_name} onChange={(e) => setInvite({ ...invite, full_name: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
          <input required type="email" placeholder="Staff email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
          <input required type="number" placeholder="Capacity" value={invite.max_capacity} onChange={(e) => setInvite({ ...invite, max_capacity: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
          <button type="submit" className="h-9 rounded-[10px] bg-[#0B1F3A] text-sm font-medium text-white">Invite Staff</button>
          {feedback && <p className="col-span-4 text-xs font-medium text-[#15803D]">{feedback}</p>}
          {errorMsg && <p className="col-span-4 text-xs font-medium text-[#B91C1C]">{errorMsg}</p>}
        </form>

        <div className="overflow-x-auto rounded-[12px] border border-[#E5E9F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E9F0] bg-[#F6F8FB] text-xs font-semibold text-[#6B7280]">
              <tr>
                <th className="px-4 py-3">Executive</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Workload</th>
                <th className="px-4 py-3">Verified Apps</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {data.length === 0 ? (
                <tr><td colSpan={6} className="p-6 text-center text-[#6B7280]">No staff members yet.</td></tr>
              ) : data.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-medium">{s.full_name} ({s.staff_code})</td>
                  <td className="px-4 py-3 text-xs text-[#6B7280]">{s.email}</td>
                  <td className="px-4 py-3 text-xs">{s.current_workload} / {s.max_capacity}</td>
                  <td className="px-4 py-3 text-xs font-medium">{s.verified_submissions}</td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={s.status === "pending" ? "Pending" : s.status}
                      variant={s.status === "active" ? "verified" : s.status === "pending" ? "pending" : "neutral"}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => removeStaff(s)}
                      className="inline-flex items-center gap-1 rounded-[8px] border border-[#FECACA] bg-[#FEE2E2] px-2.5 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FECACA]"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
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
