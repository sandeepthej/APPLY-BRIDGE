"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { STAFF_NAV } from "@/components/layout/staff-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface TaskRow {
  id: string;
  title: string;
  priority: string;
  status: string;
}

export default function StaffTasksPage() {
  const [title, setTitle] = useState("");
  const { data = [], refetch } = useQuery({
    queryKey: ["staff-tasks"],
    queryFn: () => apiFetch<TaskRow[]>("/api/v1/staff/tasks"),
  });

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/staff/tasks", { method: "POST", body: JSON.stringify({ title, priority: "medium" }) });
    setTitle("");
    refetch();
  }

  return (
    <DashboardShell roleLabel="Job Application Executive" navItems={STAFF_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Tasks & Follow-ups</h1>
        <form onSubmit={addTask} className="flex gap-2">
          <input required placeholder="New follow-up task..." value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 flex-1 rounded-[10px] border border-[#E5E9F0] bg-white px-3 text-sm" />
          <button type="submit" className="h-9 rounded-[10px] bg-[#0B1F3A] px-4 text-xs font-medium text-white">Add Task</button>
        </form>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white divide-y divide-[#E5E9F0]">
          {data.length === 0 ? <p className="p-6 text-sm text-[#6B7280]">No tasks yet.</p> : data.map((t) => (
            <div key={t.id} className="flex items-center justify-between p-4 text-sm">
              <span>{t.title}</span>
              <StatusBadge label={t.status} variant={t.status === "completed" ? "verified" : "pending"} />
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
