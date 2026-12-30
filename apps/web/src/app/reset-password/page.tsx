"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setErr(error.message);
    else router.push("/login");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F8FB] px-4">
      <div className="w-full max-w-md rounded-[12px] border border-[#E5E9F0] bg-white p-6">
        <h1 className="text-xl font-semibold text-[#0B1F3A]">Set New Password</h1>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <input required minLength={8} type="password" placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm" />
          <button type="submit" className="h-10 w-full rounded-[10px] bg-[#0B1F3A] text-sm font-medium text-white">Update Password</button>
        </form>
        {err && <p className="mt-3 text-xs text-[#B91C1C]">{err}</p>}
      </div>
    </div>
  );
}
