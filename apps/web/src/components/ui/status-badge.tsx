import React from "react";

type StatusVariant = "verified" | "pending" | "failed" | "progress" | "ai" | "neutral";

const VARIANT_STYLES: Record<StatusVariant, string> = {
  verified: "bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]",
  pending: "bg-[#FFEDD5] text-[#C2410C] border-[#FED7AA]",
  failed: "bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]",
  progress: "bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]",
  ai: "bg-[#F3E8FF] text-[#6D28D9] border-[#E9D5FF]",
  neutral: "bg-[#F6F8FB] text-[#6B7280] border-[#E5E9F0]",
};

export function StatusBadge({
  label,
  variant = "neutral",
}: {
  label: string;
  variant?: StatusVariant;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${VARIANT_STYLES[variant]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}
