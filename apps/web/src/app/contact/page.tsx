"use client";

import { useState } from "react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-shell";
import { API_BASE_URL } from "@/lib/api";

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "", website: "" });
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    try {
      const resp = await fetch(`${API_BASE_URL}/api/v1/public/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!resp.ok) throw new Error();
      setStatus("sent");
      setForm({ name: "", email: "", subject: "", message: "", website: "" });
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="min-h-screen bg-white text-[#111827]">
      <PublicHeader />
      <main className="mx-auto max-w-[700px] px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold text-[#0B1F3A]">Contact Support</h1>
        <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-[12px] border border-[#E5E9F0] p-6">
          <input type="text" className="hidden" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} aria-hidden="true" />
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
          <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
          <textarea required rows={5} placeholder="Message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-[10px] border border-[#E5E9F0] p-3 text-sm" />
          <button type="submit" disabled={status === "sending"} className="rounded-[10px] bg-[#0B1F3A] px-5 py-2.5 text-sm font-medium text-white">
            {status === "sending" ? "Sending..." : "Submit"}
          </button>
          {status === "sent" && <p className="text-sm text-[#15803D]">Thank you! We received your message.</p>}
          {status === "error" && <p className="text-sm text-[#B91C1C]">Failed to send. Please check all fields.</p>}
        </form>
      </main>
      <PublicFooter />
    </div>
  );
}
