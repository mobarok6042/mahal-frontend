"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import OsWindow from "@/components/os-window";
import SaleCenter from "@/components/sale-center";
import { authClient } from "@/lib/auth-client";
import { businessTypeLabel, fetchMyBusiness, type Business } from "@/lib/business";

const secondaryLinkClass =
  "rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300";

/** The Sell center page: signed-in users only, one business at a time. */
export default function SellCenterView() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const userId = session?.user.id;
  const [business, setBusiness] = useState<Business | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, session, router]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchMyBusiness()
      .then((result) => {
        if (cancelled) return;
        setBusiness(result);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (isPending || !session || (!loaded && !failed)) {
    return (
      <OsWindow title="Sell center">
        <p className="text-sm text-white/70">Loading sell center…</p>
      </OsWindow>
    );
  }

  if (failed) {
    return (
      <OsWindow title="Sell center">
        <p role="alert" className="text-sm text-amber-100">
          We could not load your business. Check your connection and try again.
        </p>
      </OsWindow>
    );
  }

  if (!business) {
    return (
      <OsWindow title="Sell center">
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-white/80">
            Create your business on the dashboard before recording sales.
          </p>
          <Link href="/dashboard" className={secondaryLinkClass + " text-center"}>
            Go to dashboard
          </Link>
        </div>
      </OsWindow>
    );
  }

  return (
    <OsWindow title="Sell center" wide>
      <div className="flex flex-col gap-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-200">
              {businessTypeLabel(business.type)} · {business.currency}
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">{business.name}</h2>
            <p className="text-sm text-white/70">Record a sale, check its receipt, and review recent sales.</p>
          </div>
          <Link href="/dashboard" className={secondaryLinkClass}>
            Back to dashboard
          </Link>
        </header>

        <SaleCenter currency={business.currency} />
      </div>
    </OsWindow>
  );
}
