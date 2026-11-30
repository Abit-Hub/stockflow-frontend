"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import { Store } from "lucide-react";
import { useEffect, useState } from "react";
import { getApiError } from "@/lib/utils";
import { authApi } from "@/lib/api";

const RegisterSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});
type RegisterForm = z.infer<typeof RegisterSchema>;

export default function RegisterPage() {
  const [apiError, setApiError] = useState("");
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const { register: registerUser } = useAuth();
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(RegisterSchema),
  });

  useEffect(() => {
    authApi.getSetupStatus().then(setNeedsSetup).catch(() => setNeedsSetup(true));
  }, []);

  const onSubmit = async (values: RegisterForm) => {
    setApiError("");
    try {
      await registerUser(values.name, values.email, values.password);
      router.push("/dashboard");
    } catch (err) {
      setApiError(getApiError(err));
    }
  };

  return (
    <div className="bg-white p-8 rounded-lg shadow-md">
      {/* Logo */}
      <div className="flex items-center justify-center gap-2 mb-6">
        <Store className="h-10 w-10 text-blue-600" />
        <h1 className="text-2xl font-bold text-gray-900">StockFlow</h1>
      </div>

      {needsSetup === false ? (
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Registration is closed</h2>
          <p className="text-sm text-gray-600">
            This shop is already set up. Ask the owner to create an account for you under
            Team, then sign in.
          </p>
          <Link href="/login" className="mt-6 inline-block text-blue-600 hover:text-blue-700 font-medium">
            Go to sign in
          </Link>
        </div>
      ) : needsSetup === null ? (
        <p className="text-center text-sm text-gray-500">Checking setup...</p>
      ) : (
      <>
      <h2 className="text-xl font-semibold text-gray-900 text-center mb-1">
        Set up your shop
      </h2>
      <p className="text-sm text-gray-500 text-center mb-6">
        This first account becomes the Owner. You can add staff afterwards.
      </p>

      {/* API Error Message */}
      {apiError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
          <p className="text-sm text-red-600">{apiError}</p>
        </div>
      )}

      {/* Register Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Full Name
          </label>
          <input
            id="name"
            type="text"
            {...register("name")}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="John Doe"
          />
          {errors.name && (
            <p className="text-xs text-red-600 mt-1">{errors.name.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            {...register("email")}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="john@shop.com"
          />
          {errors.email && (
            <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            {...register("password")}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="••••••••"
          />
          {errors.password && (
            <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Confirm Password
          </label>
          <input
            id="confirmPassword"
            type="password"
            {...register("confirmPassword")}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="••••••••"
          />
          {errors.confirmPassword && (
            <p className="text-xs text-red-600 mt-1">{errors.confirmPassword.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-2 px-4 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-medium"
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </button>
      </form>

      </>
      )}

      {/* Login Link */}
      <p className="mt-6 text-center text-sm text-gray-600">
        Already have an account?{" "}
        <Link
          href="/login"
          className="text-blue-600 hover:text-blue-700 font-medium"
        >
          Sign in here
        </Link>
      </p>
    </div>
  );
}
