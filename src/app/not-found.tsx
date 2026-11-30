import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center">
        <p className="text-5xl font-bold text-gray-300">404</p>
        <h1 className="mt-2 text-xl font-semibold text-gray-900">Page not found</h1>
        <Link href="/dashboard" className="mt-6 inline-block text-blue-600 hover:text-blue-700">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
