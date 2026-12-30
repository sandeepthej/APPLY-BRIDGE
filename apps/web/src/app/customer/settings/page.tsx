"use client";

import { useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV } from "@/components/layout/customer-nav";
import { apiFetch } from "@/lib/api";

export default function CustomerSettingsPage() {
  const [msg, setMsg] = useState<string | null>(null);

  async function pause() {
    const res = await apiFetch<{ status: string }>("/api/v1/customer/pause", { method: "POST" });
    setMsg(`Service status updated to ${res.status}`);
  }

  async function resume() {
    const res = await apiFetch<{ status: string }>("/api/v1/customer/resume", { method: "POST" });
    setMsg(`Service status updated to ${res.status}`);
  }

  async function exportData() {
    const data = await apiFetch("/api/v1/customer/export");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "applybridge_dpdp_export.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function requestDelete() {
    const res = await apiFetch<{ message: string }>("/api/v1/customer/delete-request", { method: "POST" });
    setMsg(res.message);
  }

  return (
    <DashboardShell roleLabel="Customer" navItems={CUSTOMER_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Controls & DPDP Privacy</h1>
        {msg && <div className="rounded-[10px] border border-[#BBF7D0] bg-[#DCFCE7] p-3 text-xs text-[#15803D]">{msg}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-3">
            <h2 className="font-semibold">Service Status</h2>
            <p className="text-xs text-[#6B7280]">Paused customers cannot receive new applications.</p>
            <div className="flex gap-2">
              <button onClick={pause} className="rounded-[10px] border border-[#E5E9F0] px-4 py-2 text-xs font-medium">Pause Service</button>
              <button onClick={resume} className="rounded-[10px] bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white">Resume Service</button>
            </div>
          </div>
          <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-3">
            <h2 className="font-semibold">DPDP Data Rights</h2>
            <div className="flex flex-wrap gap-2">
              <button onClick={exportData} className="rounded-[10px] border border-[#E5E9F0] px-4 py-2 text-xs font-medium">Download My Data (JSON)</button>
              <button onClick={requestDelete} className="rounded-[10px] bg-[#B91C1C] px-4 py-2 text-xs font-medium text-white">Request Account Deletion</button>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
