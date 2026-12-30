"use client";

import { useState } from "react";
import Script from "next/script";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, CreditCard } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV } from "@/components/layout/customer-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { API_BASE_URL, apiFetch } from "@/lib/api";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface SubRow {
  id: string;
  plan_name: string;
  price_inr: number;
  daily_limit: number;
  status: string;
  starts_at: string | null;
  ends_at: string | null;
}

interface PlanItem {
  id: string;
  name: string;
  description: string;
  price_inr: number;
  daily_application_limit: number;
  features: string[];
}

export default function CustomerSubscriptionPage() {
  const [notice, setNotice] = useState<string | null>(null);

  const { data: subs = [], refetch } = useQuery({
    queryKey: ["customer-subs"],
    queryFn: () => apiFetch<SubRow[]>("/api/v1/customer/subscription"),
  });

  const { data: plans = [] } = useQuery({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const r = await fetch(`${API_BASE_URL}/api/v1/public/plans`);
      const j = await r.json();
      return (j.data || []) as PlanItem[];
    },
  });

  async function startCheckout(planId: string) {
    setNotice(null);
    try {
      const res = await apiFetch<{
        plan: string;
        amount_inr: number;
        subscription_id: string;
        razorpay: {
          configured: boolean;
          status?: string;
          order_id?: string;
          amount_paise?: number;
          currency?: string;
          key_id?: string;
          error?: string;
        };
      }>("/api/v1/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ plan_id: planId }),
      });

      if (!res.razorpay.configured) {
        setNotice(
          `Razorpay is currently Not Configured (add RAZORPAY_ENABLED=true, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in .env). Your ${res.plan} subscription is saved as Pending.`
        );
        refetch();
        return;
      }

      if (res.razorpay.error || !res.razorpay.order_id) {
        setNotice(`Razorpay order error: ${res.razorpay.error || "Missing order_id"}`);
        return;
      }

      if (!window.Razorpay) {
        setNotice("Razorpay Checkout script is still loading. Please try again in a moment.");
        return;
      }

      const rzp = new window.Razorpay({
        key: res.razorpay.key_id,
        amount: res.razorpay.amount_paise,
        currency: res.razorpay.currency || "INR",
        name: "APPLY BRIDGE",
        description: `${res.plan} Plan`,
        order_id: res.razorpay.order_id,
        notes: { subscription_id: res.subscription_id },
        handler: () => {
          setNotice("Payment submitted! Confirming via verified Razorpay webhook...");
          setTimeout(() => refetch(), 2500);
        },
        theme: { color: "#0B1F3A" },
      });
      rzp.open();
    } catch (e: unknown) {
      setNotice(e instanceof Error ? e.message : "Could not initiate checkout.");
    }
  }

  return (
    <DashboardShell roleLabel="Customer" navItems={CUSTOMER_NAV}>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#0B1F3A]">Subscription & Payments</h1>
          <p className="text-sm text-[#6B7280]">
            Manage your plan. Application volume depends on suitable vacancies and permitted channels.
          </p>
        </div>

        {notice && (
          <div className="rounded-[10px] border border-[#FED7AA] bg-[#FFEDD5] p-3.5 text-xs font-medium text-[#C2410C]">
            {notice}
          </div>
        )}

        <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0B1F3A]">My Subscriptions</h2>
          {subs.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No subscription selected yet. Choose a plan below.</p>
          ) : (
            <div className="divide-y divide-[#E5E9F0]">
              {subs.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-medium text-[#111827]">{s.plan_name} — ₹{s.price_inr}/mo</p>
                    <p className="text-xs text-[#6B7280]">Up to {s.daily_limit} applications/day</p>
                  </div>
                  <StatusBadge label={s.status} variant={s.status === "Active" ? "verified" : "pending"} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-[12px] border border-[#E5E9F0] bg-white p-5">
              <div>
                <h3 className="text-lg font-semibold text-[#0B1F3A]">{p.name}</h3>
                <p className="mt-1 text-2xl font-semibold">₹{p.price_inr}/mo</p>
                <ul className="mt-3 space-y-1.5 text-xs text-[#6B7280]">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => startCheckout(p.id)}
                className="mt-5 inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] bg-[#0B1F3A] text-xs font-medium text-white hover:bg-[#142E52]"
              >
                <CreditCard className="h-3.5 w-3.5" /> Pay with Razorpay
              </button>
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
}
