"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface JobSource {
  id: string;
  name: string;
  source_type: string;
  base_url: string | null;
  is_active: boolean;
  automation_permitted: boolean;
}

export default function AdminJobSourcesPage() {
  const [form, setForm] = useState({ name: "", source_type: "manual", base_url: "", automation_permitted: false });
  const { data = [], refetch } = useQuery({
    queryKey: ["admin-job-sources"],
    queryFn: () => apiFetch<JobSource[]>("/api/v1/admin/job-sources"),
  });

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/admin/job-sources", { method: "POST", body: JSON.stringify(form) });
    setForm({ name: "", source_type: "manual", base_url: "", automation_permitted: false });
    refetch();
  }

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Permitted Job Sources (Phase 8)</h1>
        <form onSubmit={onCreate} className="grid gap-3 rounded-[12px] border border-[#E5E9F0] bg-white p-4 sm:grid-cols-4">
          <input required placeholder="Source name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs" />
          <select value={form.source_type} onChange={(e) => setForm({ ...form, source_type: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs">
            <option value="manual">Manual</option>
            <option value="api">Permitted API</option>
            <option value="csv">CSV Import</option>
            <option value="permitted_automation">Permitted Automation</option>
          </select>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.automation_permitted} onChange={(e) => setForm({ ...form, automation_permitted: e.target.checked })} />
            Automation permitted by site TOS
          </label>
          <button type="submit" className="h-9 rounded-[10px] bg-[#0B1F3A] text-xs font-medium text-white">Add Source</button>
        </form>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white divide-y divide-[#E5E9F0]">
          {data.map((s) => (
            <div key={s.id} className="flex items-center justify-between p-4 text-sm">
              <div>
                <p className="font-medium">{s.name}</p>
                <p className="text-xs text-[#6B7280]">{s.source_type} · {s.automation_permitted ? "Automation permitted" : "Manual/API only"}</p>
              </div>
              <StatusBadge label={s.is_active ? "Active" : "Inactive"} variant={s.is_active ? "verified" : "neutral"} />
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
