import Link from "next/link";
import { listActiveStates } from "@/lib/queries";
import { getOwnProfile, getUser } from "@/lib/session";
import { stateName } from "@/lib/states";
import { HomeStatePicker } from "./HomeStatePicker";
// import { HomeCityPicker } from "./HomeCityPicker"; // city landing search paused; use states instead

export default async function HomePage() {
  const user = await getUser();
  const profile = user ? await getOwnProfile() : null;
  const activeStates = await listActiveStates();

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
          No app, no photos, no password and semi-anonymous.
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

      <section className="card mx-auto max-w-xl text-left">
        <HomeStatePicker activeStates={activeStates} />
        <p className="mt-3 text-sm text-stone-600">
          Or,{" "}
          <Link href="/browse" className="font-semibold text-brand-600 underline">
            Search by dance
          </Link>
        </p>
        {activeStates.length > 0 && (
          <p className="mt-2 text-xs leading-relaxed text-stone-500">
            View available cities:{" "}
            {activeStates.map((code, i) => (
              <span key={code}>
                {i > 0 && ", "}
                <Link
                  href={`/browse?state=${code}`}
                  className="underline underline-offset-2 hover:text-brand-700"
                >
                  {stateName(code)}
                </Link>
              </span>
            ))}
          </p>
        )}
        {/* City autocomplete landing picker (paused):
        <HomeCityPicker />
        */}
      </section>

      <section className="text-center text-sm text-stone-500">
        Partner dances only: swing, blues, latin, kizomba, zouk, tango, country and more.
        <br />
        Currently excludes: Ballroom, solo and fitness dance styles.
      </section>
    </div>
  );
}
