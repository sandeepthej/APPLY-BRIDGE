"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  FileCheck2,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-shell";
import { StatusBadge } from "@/components/ui/status-badge";
import { API_BASE_URL } from "@/lib/api";

interface PlanItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_inr: number;
  billing_cycle: string;
  daily_application_limit: number;
  features: string[];
}

const FAQS = [
  {
    q: "Is APPLY BRIDGE a job portal or automated bot?",
    a: "Neither. APPLY BRIDGE is a managed service where a dedicated human executive discovers relevant vacancies, prepares applications, and submits them only through permitted channels.",
  },
  {
    q: "Do you ask for my Naukri, LinkedIn, or email password?",
    a: "Never. We never ask for or store your passwords for any job site or personal email account.",
  },
  {
    q: "What counts as a submitted application?",
    a: "Only applications with genuine confirmation evidence (a screenshot, confirmation text, or reference number) that have been verified. Prepared or failed attempts never count.",
  },
  {
    q: "Do you guarantee interviews or job offers?",
    a: "No. Ethical career services cannot guarantee interviews or offers. Application volume depends on suitable vacancies matching your preferences and permitted channels.",
  },
];

export default function HomePage() {
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [appsPerWeek, setAppsPerWeek] = useState(25);
  const [minutesPerApp, setMinutesPerApp] = useState(20);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactState, setContactState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [contactForm, setContactForm] = useState({ name: "", email: "", subject: "", message: "", website: "" });

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash.includes("type=invite")) {
      window.location.replace(`/staff/accept-invite${window.location.hash}`);
      return;
    }
    fetch(`${API_BASE_URL}/api/v1/public/plans`)
      .then((r) => r.json())
      .then((j) => {
        if (Array.isArray(j?.data)) setPlans(j.data);
      })
      .catch(() => {});
  }, []);

  const hoursSavedPerMonth = (((appsPerWeek * minutesPerApp) / 60) * 4.3).toFixed(1);

  async function handleContact(e: React.FormEvent) {
    e.preventDefault();
    setContactState("sending");
    try {
      const resp = await fetch(`${API_BASE_URL}/api/v1/public/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contactForm),
      });
      if (!resp.ok) throw new Error();
      setContactState("sent");
      setContactForm({ name: "", email: "", subject: "", message: "", website: "" });
    } catch {
      setContactState("error");
    }
  }

  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <PublicHeader />

      {/* 2. Hero */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E9F0] bg-[#F6F8FB] px-3 py-1 text-xs font-medium text-[#0B1F3A]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Managed Job Application Service
            </div>
            <h1 className="text-4xl font-semibold tracking-tight text-[#0B1F3A] sm:text-5xl">
              Your Career. Our Responsibility.
            </h1>
            <p className="text-lg leading-relaxed text-[#6B7280]">
              Share your resume and preferences once; a dedicated executive finds relevant jobs, submits applications through authorized channels, and uploads genuine proof for every submission.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#142E52]"
              >
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex items-center gap-2 rounded-[10px] border border-[#E5E9F0] bg-white px-5 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#F6F8FB]"
              >
                See How It Works
              </Link>
            </div>
          </div>

          {/* Clean Product Preview labelled as Sample */}
          <div className="rounded-[12px] border border-[#E5E9F0] bg-[#F6F8FB] p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0B1F3A]">Customer Application Tracker</span>
              <span className="rounded-full border border-[#E5E9F0] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#6B7280]">
                Sample Preview
              </span>
            </div>
            <div className="space-y-2.5 rounded-[10px] border border-[#E5E9F0] bg-white p-4">
              <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-2.5 text-xs">
                <div>
                  <p className="font-semibold text-[#111827]">Senior Backend Engineer — Sample Corp</p>
                  <p className="text-[#6B7280]">Bengaluru · Hybrid · Official Careers Page</p>
                </div>
                <StatusBadge label="Verified" variant="verified" />
              </div>
              <div className="flex items-center justify-between border-b border-[#E5E9F0] pb-2.5 text-xs">
                <div>
                  <p className="font-semibold text-[#111827]">Product Analyst — Sample FinTech</p>
                  <p className="text-[#6B7280]">Mumbai · Onsite · Ref #AB-SAMPLE-02</p>
                </div>
                <StatusBadge label="Awaiting verification" variant="pending" />
              </div>
              <div className="flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-[#111827]">Tech Lead — Sample Cloud</p>
                  <p className="text-[#6B7280]">Remote · Requires salary confirmation</p>
                </div>
                <StatusBadge label="Awaiting approval" variant="progress" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. The Problem */}
      <section className="border-y border-[#E5E9F0] bg-[#F6F8FB] py-16">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-2xl font-semibold text-[#0B1F3A]">The Problem</h2>
            <p className="text-base text-[#6B7280]">
              Working a 9-to-5 leaves little time or energy to search across company career pages, tailor resumes, fill repetitive forms, and track recruiter follow-ups—causing strong professionals to miss relevant openings.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Benefits */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-semibold text-[#0B1F3A]">Why APPLY BRIDGE</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: UserCheck, title: "Dedicated Executive", desc: "One primary executive manages your profile, exclusions, and daily job search." },
            { icon: Briefcase, title: "Relevant Applications", desc: "Targeted to your role, salary range, and location—never blind mass-spam." },
            { icon: FileCheck2, title: "Proof for Every Submission", desc: "Every counted application includes genuine confirmation evidence." },
            { icon: CheckCircle2, title: "Interview Tracking", desc: "Recruiter responses and scheduled interviews tracked clearly in one place." },
          ].map((b) => (
            <div key={b.title} className="rounded-[12px] border border-[#E5E9F0] bg-white p-5">
              <b.icon className="h-5 w-5 text-[#0B1F3A]" />
              <h3 className="mt-3 text-base font-semibold text-[#111827]">{b.title}</h3>
              <p className="mt-1.5 text-sm text-[#6B7280]">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. How It Works (4 steps) */}
      <section className="border-y border-[#E5E9F0] bg-[#F6F8FB] py-16">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <h2 className="text-2xl font-semibold text-[#0B1F3A]">How It Works</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: "1", title: "Share profile", desc: "Verify email, accept written authorization, upload your resume, and set exclusions." },
              { step: "2", title: "Get an executive", desc: "An admin assigns a dedicated executive to your profile." },
              { step: "3", title: "We apply", desc: "We find matching roles, check duplicates, get approval if needed, and submit." },
              { step: "4", title: "Track proof & interviews", desc: "View verified submission proof and manage recruiter responses." },
            ].map((s) => (
              <div key={s.step} className="rounded-[12px] border border-[#E5E9F0] bg-white p-5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0B1F3A] text-xs font-semibold text-white">
                  {s.step}
                </span>
                <h3 className="mt-3 text-base font-semibold text-[#111827]">{s.title}</h3>
                <p className="mt-1.5 text-sm text-[#6B7280]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Who It Is For */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-semibold text-[#0B1F3A]">Who It Is For</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {[
            { title: "Employed Switchers", desc: "Busy professionals who need discreet, structured job applications—with current-employer exclusions." },
            { title: "Active Job Seekers", desc: "Candidates who want consistent daily discipline, zero duplicate mistakes, and clear tracking." },
            { title: "Experienced Professionals", desc: "Senior specialists who want relevant roles and approval control over salary or legal declarations." },
          ].map((seg) => (
            <div key={seg.title} className="rounded-[12px] border border-[#E5E9F0] bg-white p-6">
              <h3 className="text-base font-semibold text-[#111827]">{seg.title}</h3>
              <p className="mt-2 text-sm text-[#6B7280]">{seg.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Pricing Cards (loaded from DB) */}
      <section className="border-y border-[#E5E9F0] bg-[#F6F8FB] py-16">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold text-[#0B1F3A]">Transparent Plans</h2>
              <p className="mt-1 text-sm text-[#6B7280]">
                Application volume depends on suitable vacancies and permitted channels.
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {plans.length === 0 ? (
              <div className="col-span-3 rounded-[12px] border border-[#E5E9F0] bg-white p-6 text-sm text-[#6B7280]">
                Loading plans from database...
              </div>
            ) : (
              plans.map((p) => (
                <div key={p.id} className="flex flex-col justify-between rounded-[12px] border border-[#E5E9F0] bg-white p-6">
                  <div>
                    <h3 className="text-lg font-semibold text-[#0B1F3A]">{p.name}</h3>
                    <p className="mt-2 text-3xl font-semibold text-[#111827]">
                      ₹{p.price_inr.toLocaleString("en-IN")}
                      <span className="text-sm font-normal text-[#6B7280]">/{p.billing_cycle}</span>
                    </p>
                    <p className="mt-2 text-xs text-[#6B7280]">{p.description}</p>
                    <ul className="mt-4 space-y-2 text-sm text-[#111827]">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    href="/register"
                    className="mt-6 block rounded-[10px] bg-[#0B1F3A] py-2.5 text-center text-sm font-medium text-white hover:bg-[#142E52]"
                  >
                    Choose {p.name}
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 8. Time-Saved Calculator */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1F3A]">
            <Clock className="h-4 w-4" /> ESTIMATE ONLY
          </div>
          <h2 className="mt-2 text-2xl font-semibold text-[#0B1F3A]">Time-Saved Calculator</h2>
          <div className="mt-6 grid gap-8 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label className="flex justify-between text-sm font-medium">
                  <span>Applications per week</span>
                  <span>{appsPerWeek}</span>
                </label>
                <input
                  type="range"
                  min={5}
                  max={75}
                  value={appsPerWeek}
                  onChange={(e) => setAppsPerWeek(Number(e.target.value))}
                  className="mt-2 w-full accent-[#0B1F3A]"
                />
              </div>
              <div>
                <label className="flex justify-between text-sm font-medium">
                  <span>Minutes per application</span>
                  <span>{minutesPerApp} min</span>
                </label>
                <input
                  type="range"
                  min={5}
                  max={45}
                  value={minutesPerApp}
                  onChange={(e) => setMinutesPerApp(Number(e.target.value))}
                  className="mt-2 w-full accent-[#0B1F3A]"
                />
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-[10px] border border-[#E5E9F0] bg-[#F6F8FB] p-6">
              <p className="text-sm text-[#6B7280]">Estimated time saved per month</p>
              <p className="mt-1 text-3xl font-semibold text-[#0B1F3A]">~{hoursSavedPerMonth} hours</p>
              <p className="mt-2 text-xs text-[#6B7280]">
                Estimate based on your inputs ({appsPerWeek} apps/week × {minutesPerApp} min). Actual time varies by role complexity.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Transparency */}
      <section className="border-y border-[#E5E9F0] bg-[#F6F8FB] py-16">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <h2 className="text-2xl font-semibold text-[#0B1F3A]">Built on Transparency</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6">
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#15803D]">
                <CheckCircle2 className="h-5 w-5" /> What Counts as Proof
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-[#6B7280]">
                <li>• Confirmation screenshot or document from the official portal</li>
                <li>• Application reference number and exact submission timestamp</li>
                <li>• Verified by an admin before counting toward your metrics</li>
              </ul>
            </div>
            <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6">
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#B91C1C]">
                <XCircle className="h-5 w-5" /> What We Never Do
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-[#6B7280]">
                <li>• Never ask for or store your job-site or email passwords</li>
                <li>• Never bypass CAPTCHAs, logins, rate limits, or site terms</li>
                <li>• Never invent experience, employers, or guarantee interviews</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 10. FAQ & Contact */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-semibold text-[#0B1F3A]">Frequently Asked Questions</h2>
            <div className="mt-6 space-y-3">
              {FAQS.map((f, idx) => (
                <div key={f.q} className="rounded-[10px] border border-[#E5E9F0] bg-white">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="flex w-full items-center justify-between p-4 text-left text-sm font-medium text-[#111827]"
                  >
                    <span>{f.q}</span>
                    <span className="text-[#6B7280]">{openFaq === idx ? "−" : "+"}</span>
                  </button>
                  {openFaq === idx && (
                    <div className="border-t border-[#E5E9F0] px-4 py-3 text-sm text-[#6B7280]">
                      {f.a}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-semibold text-[#0B1F3A]">Contact Us</h2>
            <form onSubmit={handleContact} className="mt-6 space-y-4 rounded-[12px] border border-[#E5E9F0] bg-white p-6">
              {/* Honeypot field */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={contactForm.website}
                onChange={(e) => setContactForm({ ...contactForm, website: e.target.value })}
                className="hidden"
                aria-hidden="true"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  required
                  placeholder="Your name"
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  className="h-10 rounded-[10px] border border-[#E5E9F0] px-3 text-sm"
                />
                <input
                  required
                  type="email"
                  placeholder="Email address"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="h-10 rounded-[10px] border border-[#E5E9F0] px-3 text-sm"
                />
              </div>
              <input
                required
                placeholder="Subject"
                value={contactForm.subject}
                onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm"
              />
              <textarea
                required
                rows={4}
                placeholder="How can we help?"
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full rounded-[10px] border border-[#E5E9F0] p-3 text-sm"
              />
              <button
                type="submit"
                disabled={contactState === "sending"}
                className="rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#142E52]"
              >
                {contactState === "sending" ? "Sending..." : "Send Message"}
              </button>
              {contactState === "sent" && (
                <p className="text-xs font-medium text-[#15803D]">Message received. Our team will respond shortly.</p>
              )}
              {contactState === "error" && (
                <p className="text-xs font-medium text-[#B91C1C]">Could not send message. Please check your inputs.</p>
              )}
            </form>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
