/** Shared auth error copy — safe to import from unit tests. */
export function mapRegisterErrorForTest(code: string | undefined): string {
  switch (code) {
    case "invalid_email":
      return "Enter a valid email address.";
    case "weak_password":
      return "Password must be at least 8 characters.";
    case "email_taken":
      return "That email already has an account — sign in instead.";
    case "not_invited":
      return "You’re not on the invite list yet. Ask a teammate to invite this email.";
    default:
      return "Couldn’t create the account. Try again.";
  }
}
