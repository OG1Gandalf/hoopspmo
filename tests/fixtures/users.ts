/** Canonical test personas. Passwords only valid in local test DB. */
export const USERS = {
  A: {
    key: "A" as const,
    email: "alice@hoops.test",
    fullName: "Alice Admin",
    password: "test-password-alice",
    roleTitle: "Producer",
  },
  B: {
    key: "B" as const,
    email: "bob@hoops.test",
    fullName: "Bob Editor",
    password: "test-password-bob",
    roleTitle: "Video Editor",
  },
  C: {
    key: "C" as const,
    email: "cara@hoops.test",
    fullName: "Cara Designer",
    password: "test-password-cara",
    roleTitle: "Designer",
  },
  O: {
    key: "O" as const,
    email: "outsider@hoops.test",
    fullName: "Omar Outsider",
    password: "test-password-omar",
    roleTitle: null,
  },
} as const;

export type TestUserKey = keyof typeof USERS;
export type TestUser = (typeof USERS)[TestUserKey];
