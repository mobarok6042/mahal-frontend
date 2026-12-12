"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { signUpErrorMessage } from "@/lib/auth-errors";
import { signUpSchema, type SignUpValues } from "@/lib/auth-schemas";
import { TextField, primaryButtonClass } from "@/components/text-field";
import OsWindow from "@/components/os-window";
import GoogleButton from "@/components/google-button";

export default function SignUpView() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: SignUpValues) {
    setServerError(null);
    const { error } = await authClient.signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
      // Absolute URL: the API redirects here after the verification link is used.
      callbackURL: `${window.location.origin}/login?verified=true`,
    });
    if (error) {
      setServerError(signUpErrorMessage(error));
      return;
    }
    setSentTo(values.email);
  }

  if (sentTo) {
    return (
      <OsWindow title="Check your email">
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-white/85">
            We sent a verification link to <span className="font-semibold">{sentTo}</span>.
            Open it to activate your account, then sign in.
          </p>
          <Link href="/login" className={`${primaryButtonClass} text-center`}>
            Go to sign in
          </Link>
        </div>
      </OsWindow>
    );
  }

  return (
    <OsWindow title="Start free pilot">
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
        {serverError ? (
          <p role="alert" className="rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm text-amber-100">
            {serverError}
          </p>
        ) : null}

        <TextField
          id="name"
          label="Your name"
          autoComplete="name"
          error={errors.name?.message}
          {...register("name")}
        />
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
          autoComplete="new-password"
          error={errors.password?.message}
          {...register("password")}
        />

        <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
          {isSubmitting ? "Creating account…" : "Create account"}
        </button>

        <GoogleButton
          label="Sign up with Google"
          disabled={isSubmitting}
          onError={setServerError}
        />

        <p className="text-center text-xs text-white/70">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-white underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </OsWindow>
  );
}
