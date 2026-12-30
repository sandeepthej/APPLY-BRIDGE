"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV } from "@/components/layout/customer-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface InterviewItem {
  id: string;
  company_name: string;
  role_title: string;
  status: string;
  scheduled_at: string | null;
}

export default function CustomerInterviewsPage() {
  const [form, setForm] = useState({ company_name: "", role_title: "", recruiter_name: "" });
  const { data = [], refetch } = useQuery({
    queryKey: ["customer-interviews"],
    queryFn: () => apiFetch<InterviewItem[]>("/api/v1/customer/interviews"),
  });

  async function addInterview(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/customer/interviews", { method: "POST", body: JSON.stringify(form) });
    setForm({ company_name: "", role_title: "", recruiter_name: "" });
    refetch();
  }

  return (
    <DashboardShell roleLabel="Customer" navItems={CUSTOMER_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Interviews & Recruiter Responses</h1>
        <form onSubmit={addInterview} className="grid gap-3 rounded-[12px] border border-[#E5E9F0] bg-white p-4 sm:grid-cols-4">
          <input required placeholder="Company" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs" />
          <input required placeholder="Role" value={form.role_title} onChange={(e) => setForm({ ...form, role_title: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs" />
          <input placeholder="Recruiter name" value={form.recruiter_name} onChange={(e) => setForm({ ...form, recruiter_name: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs" />
          <button type="submit" className="h-9 rounded-[10px] bg-[#0B1F3A] text-xs font-medium text-white">Add Response</button>
        </form>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white divide-y divide-[#E5E9F0]">
          {data.length === 0 ? <p className="p-6 text-sm text-[#6B7280]">No interviews yet.</p> : data.map((i) => (
            <div key={i.id} className="flex items-center justify-between p-4 text-sm">
              <span>{i.role_title} — {i.company_name}</span>
              <StatusBadge label={i.status} variant="progress" />
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
