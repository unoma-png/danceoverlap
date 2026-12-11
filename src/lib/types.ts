export type Role = "lead" | "follow";
export type Proficiency = "beginner" | "intermediate" | "advanced";
export type ProfileStatus = "active" | "inactive" | "deleted";
export type AgeRange = "20s-30s" | "30s-40s" | "40s-50s" | "50s-60s" | "60s-up";

export const ROLES: { value: Role; label: string }[] = [
  { value: "lead", label: "Lead" },
  { value: "follow", label: "Follow" },
];

export const PROFICIENCIES: { value: Proficiency; label: string }[] = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

// The ranges overlap on purpose: people pick whichever bucket they identify with.
export const AGE_RANGES: { value: AgeRange; label: string }[] = [
  { value: "20s-30s", label: "20s and 30s" },
  { value: "30s-40s", label: "30s and 40s" },
  { value: "40s-50s", label: "40s and 50s" },
  { value: "50s-60s", label: "50s and 60s" },
  { value: "60s-up", label: "60s and up" },
];

export const MIN_KNOWN_DANCES = 3;
export const MAX_RANKED_DANCES = 6;
export const MIN_SHARED_FOR_MATCH = 3;

export type Dance = {
  id: number;
  slug: string;
  name: string;
  category: string;
  aliases: string[];
};

export type City = {
  id: number;
  name: string;
  state: string;
  slug: string;
  pop: number;
};

/** Row shape of the `public_profiles` view: everything anyone may see. */
export type PublicProfile = {
  id: string;
  display_name: string;
  city_id: number;
  city_name: string;
  city_state: string;
  primary_role: Role;
  /** Optional and no longer collected in the UI; kept for existing profiles. */
  proficiency: Proficiency | null;
  known_dance_ids: number[];
  wanted_dance_ids: number[];
  created_at: string;
};

/** A profile as seen by its owner (adds private age range). */
export type OwnProfile = {
  id: string;
  display_name: string;
  city_id: number;
  primary_role: Role;
  /** Optional and no longer collected in the UI; kept for existing profiles. */
  proficiency: Proficiency | null;
  age_range: AgeRange | null;
  status: ProfileStatus;
  known_dance_ids: number[];
  wanted_dance_ids: number[];
  ranked_dance_ids: number[];
};

export type MatchRow = {
  profile_id: string;
  display_name: string;
  city_name: string;
  city_state: string;
  primary_role: Role;
  /** Optional and no longer collected in the UI; kept for existing profiles. */
  proficiency: Proficiency | null;
  shared_count: number;
  shared_dance_ids: number[];
};
