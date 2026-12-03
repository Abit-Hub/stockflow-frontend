"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/useAuth";
import { getApiError } from "@/lib/utils";
import { Alert, Button, Field, Input, PasswordInput } from "@/components/ui";

const RegisterSchema = z
  .object({
    businessName: z.string().trim().min(2, "Enter your shop name").max(80, "Keep it under 80 characters"),
    name: z.string().trim().min(2, "Enter your name"),
    email: z.string().min(1, "Enter your email").email("Enter a valid email address"),
    password: z.string().min(8, "Use at least 8 characters"),
    confirmPassword: z.string().min(1, "Type the password again"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "The two passwords do not match",
    path: ["confirmPassword"],
  });
type RegisterForm = z.infer<typeof RegisterSchema>;

export default function RegisterPage() {
  const [apiError, setApiError] = useState("");
  const { register: registerUser } = useAuth();
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(RegisterSchema) });

  const onSubmit = async (values: RegisterForm) => {
    setApiError("");
    try {
      await registerUser(values.businessName, values.name, values.email, values.password);
      router.push("/dashboard");
    } catch (err) {
      setApiError(getApiError(err));
    }
  };

  return (
    <>
      <h1 className="font-display text-2xl font-bold tracking-tight">Create your shop account</h1>
      <p className="mb-6 mt-1 text-muted-foreground">
        You will be the owner. You can add staff afterwards.
      </p>

      {apiError && <Alert tone="danger" className="mb-5">{apiError}</Alert>}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Shop name" hint="Printed at the top of every receipt." error={errors.businessName?.message}>
          <Input autoComplete="organization" autoFocus placeholder="Mama Tolu Stores" {...register("businessName")} />
        </Field>
        <Field label="Your name" error={errors.name?.message}>
          <Input autoComplete="name" {...register("name")} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="username" inputMode="email" placeholder="you@shop.com" {...register("email")} />
        </Field>
        <Field label="Password" hint="At least 8 characters." error={errors.password?.message}>
          <PasswordInput autoComplete="new-password" {...register("password")} />
        </Field>
        <Field label="Confirm password" error={errors.confirmPassword?.message}>
          <PasswordInput autoComplete="new-password" {...register("confirmPassword")} />
        </Field>
        <Button type="submit" block size="lg" loading={isSubmitting}>
          {isSubmitting ? "Creating your shop" : "Create my shop"}
        </Button>
      </form>

      <p className="mt-6 text-center text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
