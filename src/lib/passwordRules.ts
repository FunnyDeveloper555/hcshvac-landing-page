/** Shortest password the CRM accepts when someone sets or resets their own. */
export const MIN_PASSWORD_LENGTH = 8;

/** Returns what is wrong with a new password, or null when it can be saved. */
export function passwordProblem(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (password !== confirm) return "The two passwords do not match.";
  return null;
}

/** The page a password email opens, on whichever site the person is using. */
export function passwordPageUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}/reset-password`;
}
