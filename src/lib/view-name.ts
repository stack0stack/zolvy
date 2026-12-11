/** The two views of the app, and the cookie that keeps the reader's choice. Shared by the server and the browser. */
export type View = "simple" | "full";
export const VIEW_COOKIE = "zolvy-view";
export const asView = (value: unknown): View => (value === "full" ? "full" : "simple");
