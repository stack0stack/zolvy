import "server-only";
import { cookies } from "next/headers";
import { asView, VIEW_COOKIE, type View } from "./view-name";

/** The view the reader chose. Before they have chosen it is the simple view. Call it inside a Suspense boundary. */
export async function getView(): Promise<View> {
  return asView((await cookies()).get(VIEW_COOKIE)?.value);
}
