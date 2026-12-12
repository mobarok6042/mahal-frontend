"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { signInErrorMessage } from "@/lib/auth-errors";
import { signInSchema, type SignInValues } from "@/lib/auth-schemas";
import { TextField, primaryButtonClass } from "@/components/text-field";
import OsWindow from "@/components/os-window";
import GoogleButton from "@/components/google-button";

export default function SignInView() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  // Signed in (including straight after signing in here): go to the dashboard.
  useEffect(() => {
    if (session) router.replace("/dashboard");
  }, [session, router]);

  if (isPending || session) {
    return (
      <OsWindow title="Sign in">
        <p className="text-sm text-white/70">
          {session ? "Opening your dashboard…" : "Checking your session…"}
        </p>
      </OsWindow>
    );
  }

  return (
    <OsWindow title="Sign in">
      <VerifiedNotice />
      <SignInForm />
    </OsWindow>
  );
}

function VerifiedNotice() {
  const params = useSearchParams();
  if (params.get("verified") !== "true") return null;
  return (
    <p
      role="status"
      className="mb-4 rounded-lg border border-teal-300/40 bg-teal-400/15 px-3 py-2 text-sm text-teal-50"
    >
      Your email is verified. You can sign in now.
    </p>
  );
}

function SignInForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: SignInValues) {
    setServerError(null);
    const { error } = await authClient.signIn.email({
      email: values.email,
      password: values.password,
    });
    if (error) setServerError(signInErrorMessage(error));
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      {serverError ? (
        <p role="alert" className="rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm text-amber-100">
          {serverError}
        </p>
      ) : null}

      <TextField
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <TextField
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />

      <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </button>

      <GoogleButton disabled={isSubmitting} onError={setServerError} />

      <p className="text-center text-xs text-white/70">
        New to Mahal?{" "}
        <Link href="/register" className="font-semibold text-white underline-offset-4 hover:underline">
          Start free pilot
        </Link>
      </p>
    </form>
  );
}
