import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/session";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  invalid_link: "That sign-in link wasn't valid.",
  expired_link: "That sign-in link has expired or was already used.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getUser()) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-extrabold">Get recovery link</h1>
      <p className="text-stone-600">
        No password needed. We email you a one-time link to manage your profile.
      </p>
      {error && ERRORS[error] && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-800" role="alert">
          {ERRORS[error]} Request a new one below.
        </p>
      )}
      <SignInForm />
      <p className="text-sm text-stone-600">
        New here?{" "}
        <Link href="/create" className="font-semibold text-brand-700 underline">
          Create a dance list
        </Link>
      </p>
    </div>
  );
}
