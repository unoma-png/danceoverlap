import Link from "next/link";
import { getOwnProfile, getUser } from "@/lib/session";
import { HomeCityPicker } from "./HomeCityPicker";

export default async function HomePage() {
  const user = await getUser();
  const profile = user ? await getOwnProfile() : null;

  return (
    <div className="space-y-10">
      <section className="pt-4 text-center sm:pt-10">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          Find dancers
          <br />
          <span className="text-brand-600">with plenty of steps</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-stone-600">
          List the partner dances you know, see who shares them, and connect.
          No app, no photos, no password.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {!profile && (
            <Link href="/create" className="btn-primary !px-6 !py-3 !text-base">
              Create dance list
            </Link>
          )}
          {profile && (
            <Link href="/dashboard" className="btn-primary !px-6 !py-3 !text-base">
              My dashboard
            </Link>
          )}
        </div>
      </section>

      <section className="card mx-auto max-w-xl">
        <HomeCityPicker />
        <p className="mt-3 text-sm">
          or{" "}
          <Link href="/browse" className="font-semibold text-brand-600 underline">
            search by dance
          </Link>
        </p>
      </section>

      {/* <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["1. Build a profile", "Pick at least 3 partner dances you know, your role and level. About a minute."],
          ["2. Share your link", "Your profile gets a short link to send to friends. Browsing needs no account."],
          ["3. See your overlap", "Matches show who in your city shares your dances, and which ones."],
        ].map(([title, body]) => (
          <div key={title} className="card">
            <h2 className="font-bold">{title}</h2>
            <p className="mt-1 text-sm text-stone-600">{body}</p>
          </div>
        ))}
      </section> */}

      {/* <section className="card">
        <h2 className="font-bold">How it works</h2>
        <p className="mt-1 text-sm text-stone-600">
          <ol>
            <li>Build a dance list</li>
            <li>Share your list</li>
            <li>See who shares your dance styles</li>
          </ol>
        </p>
      </section> */}

      <section className="text-center text-sm text-stone-500">
        Partner dances only: swing, blues, latin, kizomba, zouk, tango, country and more.
        <br />
        Currently excludes: Ballroom, solo and fitness dance styles.
      </section>
    </div>
  );
}
