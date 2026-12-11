"use server";

import { cookies } from "next/headers";
import { asView, VIEW_COOKIE } from "@/lib/view-name";

/**
 * Keeps the reader's view in a cookie for a year. Setting a cookie here makes Next.js send the page
 * again in the same round trip, built for the new view. Used as a form action, so it also works
 * before the page's scripts have loaded.
 */
export async function chooseView(form: FormData): Promise<void> {
  (await cookies()).set(VIEW_COOKIE, asView(form.get("view")), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
