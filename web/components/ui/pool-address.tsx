"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { truncateSolanaAddress } from "@/lib/format-address";
import { cn } from "@/lib/utils";

interface PoolAddressProps {
  address: string;
  head?: number;
  tail?: number;
  className?: string;
  showFullOnTitle?: boolean;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback for non-HTTPS contexts.
    }
  }

  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

/** Truncated Solana pool address with 1-click copy, inline check state, and toast feedback. */
export function PoolAddress({
  address,
  head = 4,
  tail = 4,
  className,
  showFullOnTitle = true,
}: PoolAddressProps) {
  const truncated = truncateSolanaAddress(address, head, tail);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyTextWithFallback(address);
    if (!ok) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    setCopied(true);
    timerRef.current = setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 1800);
  };

  return (
    <>
      <span className={cn("inline-flex items-center gap-1.5", className)}>
        <code
          title={showFullOnTitle ? address : undefined}
          className="tabular-data rounded-[calc(var(--radius)*0.4)] border border-hairline bg-subtle px-2 py-0.5 text-xs text-ink"
        >
          {truncated}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy pool address ${truncated}`}
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-[calc(var(--radius)*0.5)] border border-transparent px-2 text-xs font-medium text-ink-secondary transition-colors hover:border-hairline hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-control cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-verified" aria-hidden="true" />
              <span className="text-verified">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">Copy address</span>
            </>
          )}
        </button>
      </span>

      {copied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-[var(--radius)] border border-verified/35 bg-surface px-3.5 py-2.5 text-xs text-ink shadow-card"
        >
          <Check className="h-3.5 w-3.5 shrink-0 text-verified" aria-hidden="true" />
          <span className="tabular-data">Copied {truncated}</span>
        </div>
      )}
    </>
  );
}
