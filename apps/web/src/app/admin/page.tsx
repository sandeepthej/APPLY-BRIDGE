"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Info } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { API_BASE_URL, apiFetch, getAccessToken } from "@/lib/api";

interface OverviewData {
  customers: { total: number; active: number; paused: number; suspended: number; unassigned: number; new_today: number };
  staff: { total: number; active: number };
  applications: { verified_total: number; verified_in_period: number; verified_today: number; verified_this_month: number; pending_verification: number; failed: number };
  interviews: { recruiter_responses: number; scheduled: number };
  subscriptions: { active: number; expired: number };
  revenue: { monthly_inr: number; total_inr: number };
}

export default function AdminDashboardPage() {
  const [dateFilter, setDateFilter] = useState("30d");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-overview", dateFilter],
    queryFn: () => apiFetch<OverviewData>(`/api/v1/admin/overview?date_filter=${dateFilter}`),
  });

  async function downloadCsv() {
    const token = await getAccessToken();
    const resp = await fetch(`${API_BASE_URL}/api/v1/admin/reports/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const csv = await resp.text();
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "applybridge_applications.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-[#0B1F3A]">Admin Overview</h1>
            <p className="text-sm text-[#6B7280]">
              Live platform metrics from PostgreSQL. Only verified proofs count as successful submissions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Date filter"
              className="h-9 rounded-[10px] border border-[#E5E9F0] bg-white px-3 text-sm"
            >
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="this_month">This month</option>
              <option value="last_month">Last month</option>
            </select>
            <button
              type="button"
              onClick={downloadCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E5E9F0] bg-white px-3 text-sm font-medium text-[#111827] hover:bg-[#F6F8FB]"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] p-4 text-sm text-[#B91C1C]">
            <span>{(error as Error).message}</span>
            <button onClick={() => refetch()} className="underline">Retry</button>
          </div>
        )}

        {isLoading || !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="h-24 animate-pulse rounded-[12px] border border-[#E5E9F0] bg-white" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Customers", value: data.customers.total, sub: `${data.customers.active} Active · ${data.customers.paused} Paused · ${data.customers.new_today} New today` },
              { label: "Unassigned Queue", value: data.customers.unassigned, sub: "Awaiting executive assignment" },
              { label: "Staff (Active / Total)", value: `${data.staff.active} / ${data.staff.total}`, sub: "Assigned executives" },
              { label: "Verified Applications", value: data.applications.verified_total, sub: `${data.applications.verified_in_period} in period · ${data.applications.verified_today} today`, tip: "Counts only applications with verified proof." },
              { label: "Pending Verification", value: data.applications.pending_verification, sub: `${data.applications.failed} Failed attempts` },
              { label: "Interviews & Responses", value: data.interviews.recruiter_responses, sub: `${data.interviews.scheduled} Scheduled` },
              { label: "Active Subscriptions", value: data.subscriptions.active, sub: `${data.subscriptions.expired} Expired` },
              { label: "Total Revenue (INR)", value: `₹${data.revenue.total_inr.toLocaleString("en-IN")}`, sub: `₹${data.revenue.monthly_inr.toLocaleString("en-IN")} this month` },
            ].map((card) => (
              <div key={card.label} className="rounded-[12px] border border-[#E5E9F0] bg-white p-5">
                <div className="flex items-center justify-between text-xs font-medium text-[#6B7280]">
                  <span>{card.label}</span>
                  {card.tip && <span title={card.tip}><Info className="h-3.5 w-3.5" /></span>}
                </div>
                <p className="mt-2 text-2xl font-semibold text-[#0B1F3A]">{card.value}</p>
                <p className="mt-1 text-xs text-[#6B7280]">{card.sub}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
