import { z } from "zod";
import { CITIES_BY_ID } from "@/lib/cities";
import { DANCES_BY_ID } from "@/lib/dances";
import { MIN_KNOWN_DANCES } from "@/lib/types";

const danceIds = z
  .array(z.coerce.number().int())
  .max(DANCES_BY_ID.size)
  .refine((ids) => ids.every((id) => DANCES_BY_ID.has(id)), "Unknown dance");

const baseProfile = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(30, "Display name must be 30 characters or fewer")
    .regex(/^[\p{L}\p{N} ._'\-]+$/u, "Use letters, numbers, spaces, dots, dashes or underscores"),
  cityId: z.coerce
    .number()
    .int()
    .refine((id) => CITIES_BY_ID.has(id), "Choose a city from the list"),
  ageRange: z
    .union([z.literal(""), z.enum(["20s-30s", "30s-40s", "40s-50s", "50s-60s", "60s-up"])])
    .optional()
    .transform((v) => (v ? v : null)),
  knownDanceIds: danceIds
    .transform((ids) => [...new Set(ids)])
    .refine((ids) => ids.length >= MIN_KNOWN_DANCES, `Pick at least ${MIN_KNOWN_DANCES} dances you know`),
  primaryRole: z.enum(["lead", "follow"], { message: "Choose lead or follow" }),
  // Optional: the UI no longer asks for a level, but existing values are preserved.
  proficiency: z
    .union([z.literal(""), z.enum(["beginner", "intermediate", "advanced"])])
    .optional()
    .transform((v) => (v ? v : null)),
  wantedDanceIds: danceIds.transform((ids) => [...new Set(ids)]),
});

function removeKnownFromWanted<T extends { knownDanceIds: number[]; wantedDanceIds: number[] }>(v: T): T {
  const known = new Set(v.knownDanceIds);
  return { ...v, wantedDanceIds: v.wantedDanceIds.filter((id) => !known.has(id)) };
}

export const profileInputSchema = baseProfile.transform(removeKnownFromWanted);
export type ProfileInput = z.output<typeof profileInputSchema>;

/**
 * Same as profileInputSchema today (no email). When you later require email at create,
 * extend with `.extend({ email: emailSchema })` and collect it in the form again.
 */
export const createProfileSchema = profileInputSchema;
export type CreateProfileInput = ProfileInput;

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email").max(254);

export const rankingSchema = z.array(z.coerce.number().int()).max(6);

/** Flattens a zod error to `{ field: message }` for form display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
