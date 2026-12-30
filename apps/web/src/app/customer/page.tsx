"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CreditCard, ExternalLink } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { CUSTOMER_NAV } from "@/components/layout/customer-nav";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiFetch } from "@/lib/api";

interface CustomerOverview {
  customer_code: string;
  full_name: string;
  status: string;
  verified_total: number;
  verified_today: number;
  verified_this_month: number;
  awaiting_verification: number;
  failed: number;
  interviews: number;
  executive: { name: string; staff_code: string } | null;
  subscription: {
    id: string;
    status: string;
    plan_slug: string;
    plan_name: string;
    price_inr: number;
    daily_limit: number;
  } | null;
  curated_jobs: {
    id: string;
    company_name: string;
    title: string;
    location: string;
    work_mode: string | null;
    url: string;
  }[];
}

export default function CustomerDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["customer-overview"],
    queryFn: () => apiFetch<CustomerOverview>("/api/v1/customer/overview"),
  });

  const isSubActive = data?.subscription?.status === "Active";

  return (
    <DashboardShell roleLabel="Customer" navItems={CUSTOMER_NAV}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-[#0B1F3A]">
              {data?.full_name ? `Welcome back, ${data.full_name}` : "Welcome to APPLY BRIDGE"}
            </h1>
            <p className="text-sm text-[#6B7280]">
              {data ? `${data.customer_code} · Your Career. Our Responsibility.` : "Loading your workspace..."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {data?.subscription && (
              <StatusBadge
                label={`${data.subscription.plan_name} (₹${data.subscription.price_inr}) · ${data.subscription.status}`}
                variant={isSubActive ? "verified" : "pending"}
              />
            )}
            {data && <StatusBadge label={data.status} variant={data.status === "Active" ? "verified" : "pending"} />}
          </div>
        </div>

        {/* Payment-First Gate */}
        {!isLoading && data && !isSubActive ? (
          <div className="rounded-[12px] border border-[#FED7AA] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-[#0B1F3A]">
              <CreditCard className="h-5 w-5" />
              Step 1: Complete Your Plan & Payment to Unlock Service
            </div>
            <p className="text-sm text-[#6B7280]">
              {data.subscription?.status === "Pending"
                ? `Your ${data.subscription.plan_name} (₹${data.subscription.price_inr}/mo) subscription is currently Pending activation. Complete payment or ask Admin to activate it.`
                : "Choose a plan (Starter ₹349, Professional ₹999, or Premium ₹1,999) first to unlock curated company links or dedicated executive applications."}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/customer/subscription"
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white"
              >
                Go to Subscription & Payment <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {data.status === "Onboarding" && (
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E5E9F0] px-4 py-2 text-xs font-medium text-[#111827]"
                >
                  Complete Profile & Resume
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Active Plan Guidance Banner */}
            {data?.subscription && (
              <div className="rounded-[12px] border border-[#E5E9F0] bg-[#F6F8FB] p-4 text-sm text-[#111827]">
                {data.subscription.plan_slug === "starter" && (
                  <p>
                    <strong>Starter Plan (₹349/mo):</strong> You receive up to <strong>10 curated company job links daily</strong> in your dashboard below so you can apply on your own.
                  </p>
                )}
                {data.subscription.plan_slug === "professional" && (
                  <p>
                    <strong>Professional Plan (₹999/mo):</strong> Upload your resume &amp; cover letter in Profile—your dedicated executive applies for you (up to 10/day) and guides you.
                  </p>
                )}
                {data.subscription.plan_slug === "premium" && (
                  <p>
                    <strong>Premium Plan (₹1,999/mo):</strong> Full-service support (up to 15/day)—we set your tailored resume &amp; cover letters, apply for everything, and provide priority interview assistance.
                  </p>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Verified Applications", value: data?.verified_total ?? "—" },
                { label: "Awaiting Verification", value: data?.awaiting_verification ?? "—" },
                { label: "Failed Attempts", value: data?.failed ?? "—" },
                { label: "Interviews & Responses", value: data?.interviews ?? "—" },
              ].map((c) => (
                <div key={c.label} className="rounded-[12px] border border-[#E5E9F0] bg-white p-5">
                  <p className="text-xs font-medium text-[#6B7280]">{c.label}</p>
                  <p className="mt-2 text-2xl font-semibold text-[#0B1F3A]">{c.value}</p>
                </div>
              ))}
            </div>

            {/* Curated Company Links (especially for Starter ₹349) */}
            <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 space-y-3">
              <h2 className="text-base font-semibold text-[#111827]">
                Curated Company Job Links (Up to {data?.subscription?.daily_limit ?? 10}/day)
              </h2>
              {!data?.curated_jobs || data.curated_jobs.length === 0 ? (
                <p className="text-sm text-[#6B7280]">No curated job links shared yet. Your executive will shortlist matching companies here.</p>
              ) : (
                <div className="divide-y divide-[#E5E9F0]">
                  {data.curated_jobs.map((j) => (
                    <div key={j.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-medium text-[#111827]">{j.title} — {j.company_name}</p>
                        <p className="text-xs text-[#6B7280]">{j.location || "—"} · {j.work_mode || "—"}</p>
                      </div>
                      <a
                        href={j.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-[8px] bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white"
                      >
                        Apply Link <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6">
              <h2 className="text-base font-semibold text-[#111827]">Assigned Executive</h2>
              <p className="mt-1 text-sm text-[#6B7280]">
                {data?.executive
                  ? `${data.executive.name} (${data.executive.staff_code})`
                  : "You are currently in the Unassigned queue awaiting executive assignment."}
              </p>
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
