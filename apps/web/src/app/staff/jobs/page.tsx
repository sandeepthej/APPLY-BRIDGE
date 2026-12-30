"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { STAFF_NAV } from "@/components/layout/staff-nav";
import { apiFetch } from "@/lib/api";

interface JobRow {
  id: string;
  company_name: string;
  title: string;
  location: string;
  work_mode: string | null;
  url: string;
}

export default function StaffJobsPage() {
  const [form, setForm] = useState({ company_name: "", title: "", url: "", location: "", work_mode: "remote" });
  const { data = [], refetch } = useQuery({
    queryKey: ["staff-jobs"],
    queryFn: () => apiFetch<JobRow[]>("/api/v1/staff/jobs"),
  });

  async function addJob(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/staff/jobs", { method: "POST", body: JSON.stringify(form) });
    setForm({ company_name: "", title: "", url: "", location: "", work_mode: "remote" });
    refetch();
  }

  return (
    <DashboardShell roleLabel="Job Application Executive" navItems={STAFF_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Job Discovery Workspace</h1>
        <form onSubmit={addJob} className="grid gap-3 rounded-[12px] border border-[#E5E9F0] bg-white p-4 sm:grid-cols-5">
          <input required placeholder="Company" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs" />
          <input required placeholder="Role title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs" />
          <input required placeholder="Job URL" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs" />
          <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs" />
          <button type="submit" className="h-9 rounded-[10px] bg-[#0B1F3A] text-xs font-medium text-white">Add Vacancy</button>
        </form>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white divide-y divide-[#E5E9F0]">
          {data.length === 0 ? (
            <p className="p-6 text-sm text-[#6B7280]">No jobs added yet.</p>
          ) : data.map((j) => (
            <div key={j.id} className="flex items-center justify-between p-4 text-sm">
              <div>
                <p className="font-medium">{j.title} — {j.company_name}</p>
                <p className="text-xs text-[#6B7280]">{j.location || "—"} · {j.work_mode || "—"}</p>
              </div>
              <a href={j.url} target="_blank" rel="noreferrer" className="text-xs font-medium text-[#0B1F3A] hover:underline">Open URL</a>
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
