"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/client";

const registerSchema = z.object({
  full_name: z.string().min(2, "Enter your full name"),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().optional(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [successCode, setSuccessCode] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  async function onSubmit(values: RegisterForm) {
    setServerError(null);
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    try {
      const resp = await fetch(`${apiUrl}/api/v1/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = await resp.json();
      if (!resp.ok) {
        setServerError(body?.error?.message || "Registration failed.");
        return;
      }
      setSuccessCode(body?.data?.customer_code || "Registered");
    } catch {
      setServerError("Could not reach the API server.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F6F8FB] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#6B7280] hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to APPLY BRIDGE
        </Link>

        <div className="rounded-[12px] border border-[#E5E9F0] bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold text-[#0B1F3A]">
              Create your account
            </h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              Register as a job seeker. Staff accounts are invited by admins.
            </p>
          </div>

          {!configured && (
            <div className="mb-5 flex items-start gap-2.5 rounded-[10px] border border-[#FED7AA] bg-[#FFEDD5] p-3 text-xs text-[#C2410C]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Auth Not Configured:</strong> Registration requires
                local Supabase or cloud Supabase credentials in <code>.env</code>.
              </div>
            </div>
          )}

          {successCode ? (
            <div className="space-y-4 rounded-[10px] border border-[#BBF7D0] bg-[#DCFCE7] p-4 text-sm text-[#15803D]">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                Account created ({successCode})
              </div>
              <p>
                Please check your email to verify your address, then sign in to
                complete onboarding.
              </p>
              <Link
                href="/login"
                className="inline-block rounded-[10px] bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white"
              >
                Go to Sign in
              </Link>
            </div>
          ) : (
            <>
              {serverError && (
                <div
                  role="alert"
                  className="mb-4 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#B91C1C]"
                >
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="full_name"
                    className="mb-1.5 block text-sm font-medium text-[#111827]"
                  >
                    Full name
                  </label>
                  <input
                    id="full_name"
                    type="text"
                    {...register("full_name")}
                    className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm focus:border-[#0B1F3A] focus:outline-none"
                  />
                  {errors.full_name && (
                    <p className="mt-1 text-xs text-[#B91C1C]">
                      {errors.full_name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="mb-1.5 block text-sm font-medium text-[#111827]"
                  >
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    {...register("email")}
                    className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm focus:border-[#0B1F3A] focus:outline-none"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-[#B91C1C]">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="phone"
                    className="mb-1.5 block text-sm font-medium text-[#111827]"
                  >
                    Phone (optional)
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    placeholder="+91"
                    {...register("phone")}
                    className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm focus:border-[#0B1F3A] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="mb-1.5 block text-sm font-medium text-[#111827]"
                  >
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    {...register("password")}
                    className="h-10 w-full rounded-[10px] border border-[#E5E9F0] px-3 text-sm focus:border-[#0B1F3A] focus:outline-none"
                  />
                  {errors.password && (
                    <p className="mt-1 text-xs text-[#B91C1C]">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 w-full rounded-[10px] bg-[#0B1F3A] text-sm font-medium text-white transition-colors hover:bg-[#142E52] disabled:opacity-50"
                >
                  {isSubmitting ? "Creating account..." : "Create Account"}
                </button>
              </form>
            </>
          )}

          <p className="mt-6 text-center text-sm text-[#6B7280]">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-[#0B1F3A] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
