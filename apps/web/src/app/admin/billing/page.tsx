"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ADMIN_NAV } from "@/components/layout/admin-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface SubRow {
  id: string;
  customer_name: string;
  customer_code: string;
  plan_name: string;
  status: string;
}
interface PlanRow {
  id: string;
  name: string;
  price_inr: number;
  daily_application_limit: number;
}
interface CustomerOpt {
  id: string;
  full_name: string;
  customer_code: string;
}

export default function AdminBillingPage() {
  const [manual, setManual] = useState({ customer_id: "", plan_id: "" });
  const [editPrice, setEditPrice] = useState<Record<string, string>>({});

  const { data: subs = [], refetch } = useQuery({
    queryKey: ["admin-subs"],
    queryFn: () => apiFetch<SubRow[]>("/api/v1/admin/subscriptions"),
  });
  const { data: plans = [], refetch: refetchPlans } = useQuery({
    queryKey: ["admin-plans"],
    queryFn: () => apiFetch<PlanRow[]>("/api/v1/admin/plans"),
  });
  const { data: customers = [] } = useQuery({
    queryKey: ["admin-customers-list"],
    queryFn: () => apiFetch<CustomerOpt[]>("/api/v1/admin/customers"),
  });

  async function activate(subId: string) {
    await apiFetch(`/api/v1/admin/subscriptions/${subId}/activate`, { method: "POST" });
    refetch();
  }

  async function createManual(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/api/v1/admin/subscriptions", {
      method: "POST",
      body: JSON.stringify({ customer_id: manual.customer_id, plan_id: manual.plan_id, days: 30 }),
    });
    setManual({ customer_id: "", plan_id: "" });
    refetch();
  }

  async function savePlanPrice(planId: string) {
    const val = Number(editPrice[planId]);
    if (!val || val < 0) return;
    await apiFetch(`/api/v1/admin/plans/${planId}`, {
      method: "PATCH",
      body: JSON.stringify({ price_inr: val }),
    });
    refetchPlans();
  }

  return (
    <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-[#0B1F3A]">Plans, Subscriptions & Billing</h1>

        <div className="grid gap-4 sm:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="rounded-[12px] border border-[#E5E9F0] bg-white p-4 space-y-2">
              <p className="font-semibold text-[#0B1F3A]">{p.name}</p>
              <p className="text-xl font-semibold">₹{p.price_inr}/mo</p>
              <p className="text-xs text-[#6B7280]">Up to {p.daily_application_limit} apps/day</p>
              <div className="flex gap-2 pt-1">
                <input
                  type="number"
                  placeholder="New ₹"
                  value={editPrice[p.id] || ""}
                  onChange={(e) => setEditPrice({ ...editPrice, [p.id]: e.target.value })}
                  className="h-8 w-24 rounded border border-[#E5E9F0] px-2 text-xs"
                />
                <button type="button" onClick={() => savePlanPrice(p.id)} className="h-8 rounded bg-[#0B1F3A] px-2.5 text-xs text-white">
                  Update Price
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={createManual} className="flex flex-wrap gap-3 rounded-[12px] border border-[#E5E9F0] bg-white p-4">
          <select required value={manual.customer_id} onChange={(e) => setManual({ ...manual, customer_id: e.target.value })} className="h-9 flex-1 rounded-[10px] border border-[#E5E9F0] px-3 text-xs">
            <option value="">Select customer...</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name || "Unnamed"} ({c.customer_code})</option>)}
          </select>
          <select required value={manual.plan_id} onChange={(e) => setManual({ ...manual, plan_id: e.target.value })} className="h-9 rounded-[10px] border border-[#E5E9F0] px-3 text-xs">
            <option value="">Select plan...</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name} (₹{p.price_inr})</option>)}
          </select>
          <button type="submit" className="h-9 rounded-[10px] bg-[#0B1F3A] px-4 text-xs font-medium text-white">Create & Activate Manual Sub</button>
        </form>

        <div className="overflow-x-auto rounded-[12px] border border-[#E5E9F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E9F0] bg-[#F6F8FB] text-xs font-semibold text-[#6B7280]">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {subs.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-medium">{s.customer_name} ({s.customer_code})</td>
                  <td className="px-4 py-3">{s.plan_name}</td>
                  <td className="px-4 py-3"><StatusBadge label={s.status} variant={s.status === "Active" ? "verified" : "pending"} /></td>
                  <td className="px-4 py-3">
                    {s.status !== "Active" && (
                      <button onClick={() => activate(s.id)} className="rounded bg-[#0B1F3A] px-3 py-1 text-xs text-white">Activate</button>
                    )}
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
