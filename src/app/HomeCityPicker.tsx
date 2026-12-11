"use client";

import { useRouter } from "next/navigation";
import { CitySelect } from "@/components/CitySelect";

export function HomeCityPicker() {
  const router = useRouter();
  return (
    <CitySelect
      label="See dancers in your city"
      value={null}
      onChange={(id) => id && router.push(`/browse?city=${id}`)}
      hint="No account needed to browse."
    />
  );
}
