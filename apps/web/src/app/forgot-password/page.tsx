"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    if (!isSupabaseConfigured()) {
      setErr("Auth is not configured.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) setErr(error.message);
    else setMsg("Password reset link sent if an account exists for that email.");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F8FB] px-4">
      <div className="w-full max-w-md rounded-[12px] border border-[#E5E9F0] bg-white p-6">
        <h1 className="text-xl font-semibold text-[#0B1F3A]">Reset Password</h1>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <input required type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
          <button type="submit" className="h-10 w-full rounded-[10px] bg-[#0B1F3A] text-sm font-medium text-white">Send Reset Link</button>
        </form>
        {msg && <p className="mt-3 text-xs text-[#15803D]">{msg}</p>}
        {err && <p className="mt-3 text-xs text-[#B91C1C]">{err}</p>}
        <Link href="/login" className="mt-4 block text-center text-xs text-[#0B1F3A] hover:underline">Back to Sign in</Link>
      </div>
    </div>
  );
}
