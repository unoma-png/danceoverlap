"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CitySelect } from "@/components/CitySelect";
import { DanceMultiSelect } from "@/components/DanceMultiSelect";
import { generateUsername, startProfile } from "@/app/create/actions";
import { saveOwnProfile } from "@/app/dashboard/actions";
import {
  AGE_RANGES,
  MIN_KNOWN_DANCES,
  PROFICIENCIES,
  ROLES,
  type AgeRange,
  type Proficiency,
  type Role,
} from "@/lib/types";

export type ProfileFormValues = {
  displayName: string;
  cityId: number | null;
  ageRange: AgeRange | "";
  knownDanceIds: number[];
  primaryRole: Role | "";
  proficiency: Proficiency | "";
  wantedDanceIds: number[];
};

const EMPTY: ProfileFormValues = {
  displayName: "",
  cityId: null,
  ageRange: "",
  knownDanceIds: [],
  primaryRole: "",
  proficiency: "",
  wantedDanceIds: [],
};

type Props =
  /** Anonymous visitor: collects email and sends a magic link. */
  | { mode: "create"; initial?: undefined }
  /** Signed in: create (no profile yet) or edit. */
  | { mode: "save"; initial?: ProfileFormValues; submitLabel?: string };

function RadioPills<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  name: string;
  options: { value: T; label: string }[];
  value: T | "";
  onChange: (v: T) => void;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-600 ${
              value === o.value
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function ProfileForm(props: Props) {
  const router = useRouter();
  const initial = props.mode === "save" && props.initial ? props.initial : EMPTY;
  const [v, setV] = useState<ProfileFormValues>(initial);
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [generating, startGenerate] = useTransition();

  const set = <K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) => {
    setV((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    // Light client-side check; the server (zod + database) is the real gatekeeper.
    const local: Record<string, string> = {};
    if (v.displayName.trim().length < 2) local.displayName = "Add a display name (initials or a nickname)";
    if (!v.cityId) local.cityId = "Choose your city";
    if (v.knownDanceIds.length < MIN_KNOWN_DANCES) {
      local.knownDanceIds = `Pick at least ${MIN_KNOWN_DANCES} dances you know (${v.knownDanceIds.length} so far)`;
    }
    if (!v.primaryRole) local.primaryRole = "Choose lead or follow";
    // Proficiency is no longer asked for (optional); see the commented-out field below.
    // if (!v.proficiency) local.proficiency = "Choose your level";
    if (props.mode === "create" && !email.trim()) local.email = "Enter your email";
    if (Object.keys(local).length) {
      showErrors(local);
      return;
    }

    const payload = { ...v };
    startTransition(async () => {
      if (props.mode === "create") {
        const res = await startProfile({ ...payload, email });
        if (res.ok) return setSentTo(res.email);
        showErrors(res.errors, res.message);
      } else {
        const res = await saveOwnProfile(payload);
        if (res.ok) {
          router.push("/dashboard");
          router.refresh();
          return;
        }
        showErrors(res.errors, res.message);
      }
    });
  }

  /**
   * Show field errors inline AND a summary next to the submit button, then scroll to the
   * first problem. Without the summary, a failed submit can look like "nothing happened"
   * when the offending field is off-screen.
   */
  function showErrors(fieldErrs: Record<string, string>, message?: string) {
    setErrors(fieldErrs);
    const labels: Record<string, string> = {
      displayName: "display name",
      email: "email",
      cityId: "city",
      ageRange: "age range",
      knownDanceIds: "dances you know",
      primaryRole: "role",
      proficiency: "proficiency",
      wantedDanceIds: "dances to learn",
    };
    const keys = Object.keys(fieldErrs).filter((k) => fieldErrs[k]);
    const parts: string[] = [];
    if (message) parts.push(message);
    if (keys.length) {
      parts.push(
        `Please check: ${keys.map((k) => `${labels[k] ?? k} (${fieldErrs[k]})`).join("; ")}.`,
      );
    }
    setFormError(parts.length ? parts.join(" ") : "Something went wrong. Please try again.");
    setTimeout(() => {
      const target = document
        .getElementById("profile-form")
        ?.querySelector<HTMLElement>("[aria-invalid='true'], fieldset p[role='alert'], p.error");
      target?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 50);
  }

  if (sentTo) {
    return (
      <div className="card text-center" role="status">
        <h2 className="text-xl font-bold">Check your email</h2>
        <p className="mt-2 text-stone-600">
          We sent a link to <strong>{sentTo}</strong>. Open it to publish your profile. Until then it stays
          private.
        </p>
        <p className="mt-3 text-sm text-stone-500">
          Already have a profile with this email? The link just signs you in to it.
        </p>
      </div>
    );
  }

  return (
    <form id="profile-form" onSubmit={submit} className="space-y-6" noValidate>
      <div className="card space-y-5">
        <div>
          <label htmlFor="displayName" className="label">
            Display name
          </label>
          <input
            id="displayName"
            className="input"
            value={v.displayName}
            maxLength={30}
            autoComplete="off"
            aria-invalid={errors.displayName ? true : undefined}
            placeholder="Initials or a nickname, e.g. JD"
            onChange={(e) => set("displayName", e.target.value)}
          />
          <p className="hint">
            Initials, a nickname or a handle. Not your full name.{" "}
            <button
              type="button"
              className="font-semibold text-brand-700 underline disabled:opacity-50"
              disabled={generating}
              onClick={() =>
                startGenerate(async () => {
                  set("displayName", await generateUsername());
                })
              }
            >
              {generating ? "Generating…" : "Generate nickname"}
            </button>
          </p>
          {errors.displayName && (
            <p className="error" role="alert">
              {errors.displayName}
            </p>
          )}
        </div>

        <CitySelect
          label="City"
          value={v.cityId}
          onChange={(id) => set("cityId", id)}
          error={errors.cityId}
          hint= '' //"Used for local discovery. We never ask for an address."
        />

        <div>
          <label htmlFor="ageRange" className="label">
            Age range <span className="font-normal text-stone-500">(optional, private)</span>
          </label>
          <select
            id="ageRange"
            className="input"
            value={v.ageRange}
            onChange={(e) => set("ageRange", e.target.value as AgeRange | "")}
          >
            <option value="">Prefer not to say</option>
            {AGE_RANGES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
          {errors.ageRange && (
            <p className="error" role="alert">
              {errors.ageRange}
            </p>
          )}
        </div>
      </div>

      <div className="card space-y-5">
        <DanceMultiSelect
          label="Dances I know (Beginner or higher)"
          value={v.knownDanceIds}
          onChange={(ids) => {
            set("knownDanceIds", ids);
            // A dance you know is no longer something you want to learn.
            setV((p) => ({ ...p, wantedDanceIds: p.wantedDanceIds.filter((w) => !ids.includes(w)) }));
          }}
          hint={`Pick at least ${MIN_KNOWN_DANCES}. Selected: ${v.knownDanceIds.length}`}
          error={errors.knownDanceIds}
        />

        <RadioPills<Role>
          legend="Primary role"
          name="primaryRole"
          options={ROLES}
          value={v.primaryRole}
          onChange={(r) => set("primaryRole", r)}
          error={errors.primaryRole}
        />

        {/* Proficiency is optional and no longer collected (was one level per profile).
        <RadioPills<Proficiency>
          legend="Proficiency"
          name="proficiency"
          options={PROFICIENCIES}
          value={v.proficiency}
          onChange={(p) => set("proficiency", p)}
          error={errors.proficiency}
        />
        */}

        <DanceMultiSelect
          label="Dances I want to learn"
          value={v.wantedDanceIds}
          onChange={(ids) => set("wantedDanceIds", ids)}
          disabledIds={v.knownDanceIds}
          hint="Optional"
          error={errors.wantedDanceIds}
        />
      </div>

      {formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-800" role="alert">
          {formError}
        </p>
      )}

      {props.mode === "create" ? (
        // Email comes last, next to the button, so people see how short the form is before
        // they are asked for it.
        <div className="card space-y-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="email" className="label">
                Email
              </label>
              <input
                id="email"
                type="email"
                className="input"
                autoComplete="email"
                value={email}
                aria-invalid={errors.email ? true : undefined}
                placeholder="you@example.com"
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((p) => ({ ...p, email: "" }));
                }}
              />
            </div>
            <button type="submit" className="btn-primary sm:py-3" disabled={pending}>
              {pending ? "Saving…" : "Create profile and email me a link"}
            </button>
          </div>
          <p className="hint">Private. Sends a link to recover access to your list. No password.</p>
          {errors.email && (
            <p className="error" role="alert">
              {errors.email}
            </p>
          )}
        </div>
      ) : (
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={pending}>
          {pending ? "Saving…" : (props.submitLabel ?? "Save profile")}
        </button>
      )}
    </form>
  );
}
