"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV } from "@/components/layout/customer-nav";
import { apiFetch } from "@/lib/api";

export default function CustomerExecutivePage() {
  const [body, setBody] = useState("");
  const { data: exec } = useQuery({
    queryKey: ["customer-executive"],
    queryFn: () => apiFetch<{ staff_code: string; full_name: string; assigned_at: string } | null>("/api/v1/customer/executive"),
  });
  const { data: messages = [], refetch } = useQuery({
    queryKey: ["customer-exec-messages"],
    queryFn: () => apiFetch<{ id: string; body: string; created_at: string }[]>("/api/v1/customer/executive/messages"),
  });

  async function sendMsg(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/customer/executive/messages", { method: "POST", body: JSON.stringify({ body }) });
    setBody("");
    refetch();
  }

  return (
    <DashboardShell roleLabel="Customer" navItems={CUSTOMER_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">My Executive</h1>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6">
          {exec ? (
            <p className="text-sm font-medium">{exec.full_name} ({exec.staff_code}) · Assigned {new Date(exec.assigned_at).toLocaleDateString("en-IN")}</p>
          ) : (
            <p className="text-sm text-[#6B7280]">No executive assigned yet.</p>
          )}
        </div>
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold">Messages</h2>
          <div className="space-y-2">
            {messages.map((m) => (
              <div key={m.id} className="rounded-[8px] bg-[#F6F8FB] p-3 text-sm">{m.body}</div>
            ))}
          </div>
          <form onSubmit={sendMsg} className="flex gap-2">
            <input required placeholder="Message your executive..." value={body} onChange={(e) => setBody(e.target.value)} className="h-9 flex-1 rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
            <button type="submit" className="h-9 rounded-[10px] bg-[#0B1F3A] px-4 text-xs font-medium text-white">Send</button>
          </form>
        </div>
      </div>
    </DashboardShell>
  );
}
