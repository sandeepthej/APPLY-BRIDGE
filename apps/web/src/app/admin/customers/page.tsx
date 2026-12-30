"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search, UserPlus, X } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface CustomerRow {
  id: string;
  customer_code: string;
  full_name: string;
  email: string;
  phone: string | null;
  experience_years: number | null;
  current_title: string | null;
  status: string;
  executive: string;
  application_count: number;
}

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

export default function AdminCustomersPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [assignTarget, setAssignTarget] = useState<CustomerRow | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [assignReason, setAssignReason] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const { data = [], isLoading, refetch } = useQuery({
    queryKey: ["admin-customers", search, statusFilter],
    queryFn: () =>
      apiFetch<CustomerRow[]>(
        `/api/v1/admin/customers?search=${encodeURIComponent(search)}&status=${encodeURIComponent(statusFilter)}`
      ),
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ["admin-staff"],
    queryFn: () => apiFetch<StaffItem[]>("/api/v1/admin/staff"),
  });

  async function confirmAssign() {
    if (!assignTarget || !selectedStaffId) return;
    setAssigning(true);
    try {
      await apiFetch("/api/v1/admin/assignments", {
        method: "POST",
        body: JSON.stringify({
          customer_id: assignTarget.id,
          staff_id: selectedStaffId,
          reason: assignReason || "Assigned from customer directory",
        }),
      });
      setBanner(`Assigned ${assignTarget.full_name || assignTarget.customer_code} successfully. Both executive and customer were notified.`);
      setAssignTarget(null);
      setSelectedStaffId("");
      setAssignReason("");
      refetch();
    } finally {
      setAssigning(false);
    }
  }

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-[#0B1F3A]">Customers</h1>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6B7280]" />
              <input
                placeholder="Search name, code, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 rounded-[10px] border border-[#E5E9F0] bg-white pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-[10px] border border-[#E5E9F0] bg-white px-3 text-sm"
            >
              <option value="">All statuses</option>
              <option value="Onboarding">Onboarding</option>
              <option value="Unassigned">Unassigned</option>
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>
        </div>

        {banner && (
          <div className="rounded-[10px] border border-[#BBF7D0] bg-[#DCFCE7] p-3 text-xs font-medium text-[#15803D]">
            {banner}
          </div>
        )}

        <div className="overflow-x-auto rounded-[12px] border border-[#E5E9F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E9F0] bg-[#F6F8FB] text-xs font-semibold text-[#6B7280]">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Executive</th>
                <th className="px-4 py-3">Apps</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {isLoading ? (
                <tr><td colSpan={6} className="p-6 text-center text-[#6B7280]">Loading customers...</td></tr>
              ) : data.length === 0 ? (
                <tr><td colSpan={6} className="p-6 text-center text-[#6B7280]">No customers found.</td></tr>
              ) : (
                data.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F6F8FB]">
                    <td className="px-4 py-3">
                      <Link href={`/admin/customers/${c.id}`} className="font-medium text-[#0B1F3A] hover:underline">
                        {c.full_name || "Unnamed"} <span className="text-xs text-[#6B7280]">({c.customer_code})</span>
                      </Link>
                      <p className="text-xs text-[#6B7280]">{c.current_title || "—"} {c.experience_years !== null ? `· ${c.experience_years}y` : ""}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6B7280]">
                      <div>{c.email}</div>
                      <div>{c.phone || "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">{c.executive}</td>
                    <td className="px-4 py-3 text-xs font-medium">{c.application_count}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={c.status}
                        variant={c.status === "Active" ? "verified" : c.status === "Unassigned" ? "pending" : "neutral"}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setAssignTarget(c);
                          setSelectedStaffId("");
                        }}
                        className="inline-flex items-center gap-1 rounded-[8px] bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#142E52]"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {c.executive === "Unassigned" ? "Assign" : "Reassign"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign Executive Drawer / Modal */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-[12px] border border-[#E5E9F0] bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-3">
              <div>
                <h2 className="text-base font-semibold text-[#0B1F3A]">
                  Assign Executive to {assignTarget.full_name || assignTarget.customer_code}
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Current: {assignTarget.executive}
                </p>
              </div>
              <button type="button" onClick={() => setAssignTarget(null)} className="text-[#6B7280] hover:text-[#111827]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {staffList.filter((s) => s.status === "active").length === 0 ? (
                <p className="text-sm text-[#6B7280]">
                  No active staff members yet. Invite staff in the Staff tab first.
                </p>
              ) : (
                staffList
                  .filter((s) => s.status === "active")
                  .map((s) => (
                    <label
                      key={s.id}
                      className={`flex cursor-pointer items-center justify-between rounded-[10px] border p-3 text-sm ${
                        selectedStaffId === s.id ? "border-[#0B1F3A] bg-[#F6F8FB]" : "border-[#E5E9F0]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="staff"
                          checked={selectedStaffId === s.id}
                          onChange={() => setSelectedStaffId(s.id)}
                        />
                        <div>
                          <p className="font-medium text-[#111827]">
                            {s.full_name} <span className="text-xs text-[#6B7280]">({s.staff_code})</span>
                          </p>
                          <p className="text-xs text-[#6B7280]">{s.email}</p>
                        </div>
                      </div>
                      <div className="text-right text-xs text-[#6B7280]">
                        <p className="font-medium text-[#111827]">
                          {s.current_workload} / {s.max_capacity} customers
                        </p>
                        <p>{s.verified_submissions} verified apps</p>
                      </div>
                    </label>
                  ))
              )}
            </div>

            <div className="mt-4 space-y-3">
              <input
                placeholder="Reason (optional, e.g., Initial assignment)"
                value={assignReason}
                onChange={(e) => setAssignReason(e.target.value)}
                className="h-9 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignTarget(null)}
                  className="rounded-[10px] border border-[#E5E9F0] px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedStaffId || assigning}
                  onClick={confirmAssign}
                  className="rounded-[10px] bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
                >
                  {assigning ? "Assigning..." : "Confirm Assignment"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
