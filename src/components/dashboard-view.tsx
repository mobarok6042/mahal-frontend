"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import {
  BUSINESS_TYPES,
  CURRENCIES,
  businessTypeLabel,
  createBusiness,
  createBusinessSchema,
  fetchMyBusiness,
  type Business,
  type CreateBusinessValues,
} from "@/lib/business";
import { SelectField, TextField, primaryButtonClass } from "@/components/text-field";
import OsWindow from "@/components/os-window";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; business: Business | null };

/**
 * Signed-in home. A user without a business is asked to create one first;
 * everyone else sees their business dashboard.
 */
export default function DashboardView() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const userId = session?.user.id;

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, session, router]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchMyBusiness()
      .then((business) => {
        if (!cancelled) setState({ status: "ready", business });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  if (isPending || !session || state.status === "loading") {
    return (
      <OsWindow title="Dashboard">
        <p className="text-sm text-white/70">Loading your dashboard…</p>
      </OsWindow>
    );
  }

  if (state.status === "error") {
    return (
      <OsWindow title="Dashboard">
        <div className="flex flex-col gap-4">
          <p role="alert" className="text-sm text-amber-100">
            We could not load your business. Check your connection and try again.
          </p>
          <button
            type="button"
            className={primaryButtonClass}
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </div>
      </OsWindow>
    );
  }

  if (!state.business) {
    return (
      <OsWindow title="Set up your business">
        <CreateBusinessForm
          ownerName={session.user.name}
          onCreated={(business) => setState({ status: "ready", business })}
        />
      </OsWindow>
    );
  }

  return (
    <OsWindow title={state.business.name} wide>
      <BusinessDashboard business={state.business} userName={session.user.name} />
    </OsWindow>
  );
}

function CreateBusinessForm({
  ownerName,
  onCreated,
}: {
  ownerName: string;
  onCreated: (business: Business) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateBusinessValues>({
    resolver: zodResolver(createBusinessSchema),
    defaultValues: { name: "", type: undefined, currency: "BDT", phone: "", address: "" },
  });

  async function onSubmit(values: CreateBusinessValues) {
    setServerError(null);
    const result = await createBusiness(values);
    if ("business" in result) {
      onCreated(result.business);
      return;
    }
    if (result.status === 409) {
      // Created in another tab: load it instead.
      const existing = await fetchMyBusiness().catch(() => null);
      if (existing) {
        onCreated(existing);
        return;
      }
    }
    if (result.status === 400 && result.error.fields) {
      for (const [field, messages] of Object.entries(result.error.fields)) {
        setError(field as keyof CreateBusinessValues, { message: messages[0] });
      }
      return;
    }
    if (result.status === 401) {
      setServerError("Your session has ended. Sign in again.");
      return;
    }
    setServerError("We could not create your business. Try again.");
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-200">
          Welcome, {ownerName}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-white/80">
          Tell us about your business to create your dashboard. You can change these details later.
        </p>
      </div>

      {serverError ? (
        <p role="alert" className="rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm text-amber-100">
          {serverError}
        </p>
      ) : null}

      <TextField
        id="business-name"
        label="Business name"
        autoComplete="organization"
        error={errors.name?.message}
        {...register("name")}
      />
      <SelectField
        id="business-type"
        label="Business type"
        placeholder="Choose a type"
        options={BUSINESS_TYPES}
        defaultValue=""
        error={errors.type?.message}
        {...register("type")}
      />
      <SelectField
        id="business-currency"
        label="Currency"
        options={CURRENCIES}
        error={errors.currency?.message}
        {...register("currency")}
      />
      <TextField
        id="business-phone"
        label="Phone (optional)"
        type="tel"
        autoComplete="tel"
        error={errors.phone?.message}
        {...register("phone")}
      />
      <TextField
        id="business-address"
        label="Address (optional)"
        autoComplete="street-address"
        error={errors.address?.message}
        {...register("address")}
      />

      <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
        {isSubmitting ? "Creating dashboard…" : "Create dashboard"}
      </button>
    </form>
  );
}

const modules = [
  "Products and inventory",
  "Purchases",
  "Sales and orders",
  "Expenses and profit",
  "Invoices",
  "Team and permissions",
];

function BusinessDashboard({ business, userName }: { business: Business; userName: string }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    const { error } = await authClient.signOut();
    if (error) {
      setSigningOut(false);
      return;
    }
    router.replace("/");
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-200">
            {businessTypeLabel(business.type)} · {business.currency}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">{business.name}</h2>
          <p className="text-sm text-white/70">Signed in as {userName}</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/"
            className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            Home
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-60"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
        {modules.map((module) => (
          <li
            key={module}
            className="rounded-xl border border-white/15 bg-black/20 p-4"
          >
            <p className="text-sm font-semibold">{module}</p>
            <p className="mt-1 text-xs text-white/60">Coming soon</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
