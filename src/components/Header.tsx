import Link from "next/link";
import { isAnonymousUser } from "@/lib/auth/user";
import { getUser } from "@/lib/session";
import { SignOutButton } from "@/components/SignOutButton";

export async function Header() {
  const user = await getUser();
  return (
    <header className="border-b border-stone-200 bg-white">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6"
      >
        <Link href="/" className="text-lg font-extrabold tracking-tight text-brand-600">
          Dance Overlap
        </Link>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-stone-700">
          <Link href="/browse" className="hover:text-brand-700">
            Browse
          </Link>
          <Link href="/match" className="hover:text-brand-700">
            Matches
          </Link>
          {user ? (
            <>
              <Link href="/dashboard" className="hover:text-brand-700">
                My dashboard
              </Link>
              <SignOutButton needsEmail={isAnonymousUser(user)} />
            </>
          ) : (
            <>
              <Link href="/signin" className="hover:text-brand-700">
                Share
              </Link>
              <Link href="/create" className="btn-primary !py-1.5">
                Create dance list
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
