import { describe, expect, it } from "vitest";
import { isValidRanking, normalizeRanking, reorder } from "@/lib/ranking";

describe("normalizeRanking", () => {
  it("keeps only known dances, removes duplicates and preserves order", () => {
    expect(normalizeRanking([5, 1, 1, 9, 2], [1, 2, 5])).toEqual([5, 1, 2]);
  });

  it("is limited to six dances", () => {
    expect(normalizeRanking([1, 2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 7, 8])).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe("isValidRanking", () => {
  const known = [1, 2, 3, 4, 5, 6, 7];
  it("accepts up to six unique known dances", () => {
    expect(isValidRanking([3, 1], known)).toBe(true);
    expect(isValidRanking([], known)).toBe(true);
  });
  it("rejects more than six, duplicates and unknown dances", () => {
    expect(isValidRanking(known, known)).toBe(false);
    expect(isValidRanking([1, 1], known)).toBe(false);
    expect(isValidRanking([99], known)).toBe(false);
  });
});

describe("reorder", () => {
  it("moves an item (drag and drop) without mutating the input", () => {
    const list = [1, 2, 3, 4];
    expect(reorder(list, 3, 0)).toEqual([4, 1, 2, 3]);
    expect(reorder(list, 0, 2)).toEqual([2, 3, 1, 4]);
    expect(list).toEqual([1, 2, 3, 4]);
  });
});
