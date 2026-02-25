const blockedTerms = ["nsfw", "nude", "explicit", "gore", "violence", "hate", "racist", "terror"];
const reviewTerms = ["kill", "weapon", "blood", "adult"];

export function runModerationChecks(input: string): {
  status: "ok" | "review" | "blocked";
  reason?: string;
} {
  const value = input.toLowerCase();

  if (blockedTerms.some((term) => value.includes(term))) {
    return {
      status: "blocked",
      reason: "blocked-term",
    };
  }

  if (reviewTerms.some((term) => value.includes(term))) {
    return {
      status: "review",
      reason: "review-term",
    };
  }

  return { status: "ok" };
}
