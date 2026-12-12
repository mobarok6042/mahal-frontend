"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

type GoogleButtonProps = {
  label?: string;
  disabled?: boolean;
  /** Called with a user-facing message when Google sign-in cannot start. */
  onError: (message: string) => void;
};

/** "Or" divider plus a Google button. Google creates the account on first use, so it serves sign-up and sign-in. */
export default function GoogleButton({
  label = "Continue with Google",
  disabled,
  onError,
}: GoogleButtonProps) {
  const [starting, setStarting] = useState(false);

  async function handleClick() {
    setStarting(true);
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: `${window.location.origin}/dashboard`,
    });
    // On success the browser is already leaving for Google.
    if (error) {
      onError(
        error.status === 429
          ? "Too many attempts. Wait a few minutes and try again."
          : "We could not start Google sign-in. Try again.",
      );
      setStarting(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-white/50">
        <span className="h-px flex-1 bg-white/20" />
        or
        <span className="h-px flex-1 bg-white/20" />
      </div>

      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || starting}
        className="w-full rounded-lg border border-white/30 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-60"
      >
        {starting ? "Opening Google…" : label}
      </button>
    </>
  );
}
