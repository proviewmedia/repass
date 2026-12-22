import { cookies } from "next/headers";

// Remembers the email someone just typed, for ten minutes, so the "check your
// inbox" screen can say where the link went and offer to send it again, and
// so a failed log in keeps the email filled in. Kept in a cookie rather than
// the address bar, where it would land in browser history and server logs.
// Never holds a password.
const NAME = "rp_email";

export async function rememberEmail(email: string) {
  (await cookies()).set(NAME, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 10,
    path: "/",
  });
}

export async function recalledEmail(): Promise<string> {
  return (await cookies()).get(NAME)?.value ?? "";
}

export async function forgetEmail() {
  (await cookies()).delete(NAME);
}
