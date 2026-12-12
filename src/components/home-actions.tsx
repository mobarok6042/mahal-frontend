"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const primaryClass =
  "rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 shadow transition-colors hover:bg-teal-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300";
const secondaryClass =
  "rounded-lg border border-white/30 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-60";

/** Landing page buttons: sign-up and sign-in for visitors, dashboard and sign-out for signed-in users. */
export default function HomeActions() {
  const { data: session } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await authClient.signOut();
    setSigningOut(false);
  }

  if (session) {
    return (
      <div className="mt-4 flex flex-wrap gap-3 sm:mt-6">
        <Link href="/dashboard" className={primaryClass}>
          Go to dashboard
        </Link>
        <button type="button" onClick={handleSignOut} disabled={signingOut} className={secondaryClass}>
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-wrap gap-3 sm:mt-6">
      <Link href="/register" className={primaryClass}>
        Start free pilot
      </Link>
      <Link href="/login" className={secondaryClass}>
        Sign in
      </Link>
    </div>
  );
}
