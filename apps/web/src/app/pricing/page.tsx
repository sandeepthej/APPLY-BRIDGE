"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-shell";
import { API_BASE_URL } from "@/lib/api";

interface PlanItem {
  id: string;
  name: string;
  description: string;
  price_inr: number;
  billing_cycle: string;
  features: string[];
}

export default function PricingPage() {
  const [plans, setPlans] = useState<PlanItem[]>([]);

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/v1/public/plans`)
      .then((r) => r.json())
      .then((j) => Array.isArray(j?.data) && setPlans(j.data))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <PublicHeader />
      <main className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold text-[#0B1F3A]">Pricing</h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          Application volume depends on suitable vacancies and permitted channels. We never guarantee interviews or jobs.
        </p>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-[12px] border border-[#E5E9F0] bg-[#F6F8FB] p-6">
              <div>
                <h2 className="text-lg font-semibold text-[#0B1F3A]">{p.name}</h2>
                <p className="mt-2 text-3xl font-semibold">₹{p.price_inr.toLocaleString("en-IN")}<span className="text-sm font-normal text-[#6B7280]">/{p.billing_cycle}</span></p>
                <p className="mt-2 text-xs text-[#6B7280]">{p.description}</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link href="/register" className="mt-6 block rounded-[10px] bg-[#0B1F3A] py-2.5 text-center text-sm font-medium text-white">
                Get Started
              </Link>
            </div>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
