"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/useAuth";
import { authApi } from "@/lib/api";
import { getApiError } from "@/lib/utils";
import { Alert, Button, Field, Input, PasswordInput } from "@/components/ui";

const LoginSchema = z.object({
  email: z.string().min(1, "Enter your email").email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
type LoginForm = z.infer<typeof LoginSchema>;

/** Only follow same-site paths, so a crafted ?from= cannot send people elsewhere. */
function safeNext(from: string | null): string {
  if (!from || !from.startsWith("/") || from.startsWith("//") || from.startsWith("/login")) return "/dashboard";
  return from;
}

function LoginForm() {
  const [apiError, setApiError] = useState("");
  const [needsSetup, setNeedsSetup] = useState(false);
  const { login } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("from"));

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(LoginSchema) });

  // The "set up your shop" link only matters before the first owner exists
  useEffect(() => {
    authApi.getSetupStatus().then(setNeedsSetup).catch(() => setNeedsSetup(false));
  }, []);

  const onSubmit = async (values: LoginForm) => {
    setApiError("");
    try {
      await login(values.email, values.password);
      router.push(next);
    } catch (err) {
      setApiError(getApiError(err));
    }
  };

  return (
    <>
      <h1 className="mb-6 font-display text-2xl font-bold tracking-tight">Sign in to your shop</h1>

      {apiError && <Alert tone="danger" className="mb-5">{apiError}</Alert>}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="username" autoFocus inputMode="email" placeholder="you@shop.com" {...register("email")} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" {...register("password")} />
        </Field>
        <Button type="submit" block size="lg" loading={isSubmitting}>
          {isSubmitting ? "Signing in" : "Sign in"}
        </Button>
      </form>

      {needsSetup && (
        <p className="mt-6 text-center text-muted-foreground">
          New shop?{" "}
          <Link href="/register" className="font-semibold text-primary underline-offset-4 hover:underline">
            Set it up
          </Link>
        </p>
      )}
    </>
  );
}

export default function LoginPage() {
  // useSearchParams needs a Suspense boundary
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
