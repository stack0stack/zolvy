"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import { Check, Layers, LayoutDashboard, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { chooseView } from "@/app/actions/view";
import { asView, type View } from "@/lib/view-name";

/*
 * The view lives in a cookie. The server reads it and builds only that view. In the browser, a
 * script in the page head copies it onto the root element before the first paint (data-mode), and
 * marks a visitor who has not chosen yet (data-choose). Everything here reads those two attributes.
 */

const viewListeners = new Set<() => void>();
const onView = (fn: () => void) => {
  viewListeners.add(fn);
  return () => {
    viewListeners.delete(fn);
  };
};
const readView = (): View => asView(document.documentElement.dataset.mode);
const readChoosing = () => document.documentElement.dataset.choose === "1";

/** The view the reader is on. Before the page wakes up it reads as simple; the page itself is already right, it comes from the server. */
export function useView(): View {
  return useSyncExternalStore(onView, readView, () => "simple");
}

/** Shows the chosen view at once (menu, tabs, switch) while the server builds the page for it. */
function applyView(view: View) {
  const root = document.documentElement;
  root.dataset.mode = view;
  delete root.dataset.choose;
  viewListeners.forEach((fn) => fn());
}

// How many view changes are on their way to the server. While any is, a bar runs along the top of the screen.
let switching = 0;
const progressListeners = new Set<() => void>();
const onProgress = (fn: () => void) => {
  progressListeners.add(fn);
  return () => {
    progressListeners.delete(fn);
  };
};
function bump(delta: number) {
  switching = Math.max(0, switching + delta);
  progressListeners.forEach((fn) => fn());
}

/** Reports a form's pending change to the bar at the top of the screen. */
function PendingSignal() {
  const { pending } = useFormStatus();
  useEffect(() => {
    if (!pending) return;
    bump(1);
    return () => bump(-1);
  }, [pending]);
  return null;
}

/** The thin bar at the top of the screen while the page for the other view is on its way. */
export function ViewProgress() {
  const busy = useSyncExternalStore(onProgress, () => switching > 0, () => false);
  if (!busy) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden">
      <span aria-hidden="true" className="view-progress block h-full w-1/3 rounded-full bg-brand" />
      <span className="sr-only">Opening the view you picked</span>
    </div>
  );
}

/**
 * A form that switches the view. The server action sets the cookie and sends the page back built for
 * that view. It is a real form, so a tap counts even before the page's scripts have loaded.
 */
function ViewForm({ children, className = "", formRef, ...rest }: { children: React.ReactNode; className?: string; formRef?: React.Ref<HTMLFormElement> } & Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit">) {
  return (
    <form
      {...rest}
      ref={formRef}
      action={chooseView}
      onSubmit={(e) => applyView(asView(((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value))}
      className={className}
    >
      <PendingSignal />
      {children}
    </form>
  );
}

/** A button inside a view form. It shows a spinner while the page for its view is on its way. */
function ViewButton({ view, className, children, buttonRef, ...rest }: { view: View; className: string; children: React.ReactNode; buttonRef?: React.Ref<HTMLButtonElement> } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "value" | "type" | "name">) {
  const { pending, data } = useFormStatus();
  const busy = pending && data?.get("view") === view;
  return (
    <button {...rest} ref={buttonRef} type="submit" name="view" value={view} aria-busy={busy || undefined} className={className}>
      {children}
      {busy && <span aria-hidden="true" className="spinner ml-1.5 inline-block shrink-0 align-[-3px]" />}
    </button>
  );
}

/** The switch between the two views. Its pressed look comes from the root element, so it is right from the first paint. */
export function ModeSwitch({ className = "" }: { className?: string }) {
  const view = useView();
  return (
    <ViewForm className={className}>
      <div role="group" aria-label="View" className="grid grid-cols-2 gap-1 rounded-full bg-raised p-1">
        {(["simple", "full"] as const).map((v) => (
          <ViewButton key={v} view={v} aria-pressed={view === v} data-view={v} className="view-btn press flex min-h-9 items-center justify-center rounded-full px-3 text-sm font-semibold text-muted transition-colors">
            {v === "simple" ? "Simple" : "Full"}
          </ViewButton>
        ))}
      </div>
    </ViewForm>
  );
}

/** Shown at the end of a short page: says what the full view adds and switches to it. */
export function FullViewCard({ children }: { children: React.ReactNode }) {
  return (
    <section aria-label="The full view" className="simple-only flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card bg-card p-5">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-raised">
        <Layers className="size-5 text-brand-text" />
      </span>
      <p className="min-w-[200px] flex-1">
        <span className="block font-semibold">This is the short view</span>
        <span className="block text-sm text-muted">{children}</span>
      </p>
      <ViewForm className="shrink-0">
        <ViewButton view="full" className="press flex min-h-11 items-center rounded-full bg-raised px-5 font-semibold">
          Show the full view
        </ViewButton>
      </ViewForm>
    </section>
  );
}

const CHOICES: { view: View; title: string; badge: string; points: string[]; icon: typeof ShieldCheck }[] = [
  { view: "simple", title: "Simple", badge: "Best if you are new to crypto", icon: ShieldCheck, points: ["Check a token before you buy it", "Ask questions in your own words", "Watchlist and price alerts"] },
  { view: "full", title: "Full", badge: "For people who trade every day", icon: LayoutDashboard, points: ["Live boards of new tokens", "Top traders and copy trading", "PnL calendar and limit orders"] },
];

/**
 * Asked once, on the first visit: the simple view or the full one. The dialog is in every page and
 * the head script shows it only to a visitor who has not chosen, before the first paint. Escape or
 * a tap outside keeps the simple view.
 */
export function ViewChooser() {
  const open = useSyncExternalStore(onView, readChoosing, () => false);
  const form = useRef<HTMLFormElement>(null);
  const simple = useRef<HTMLButtonElement>(null);
  const keepSimple = () => form.current?.requestSubmit(simple.current);

  useEffect(() => {
    if (!open) return;
    simple.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        form.current?.requestSubmit(simple.current);
      }
      // Keeps the keyboard inside the dialog while it is open.
      if (e.key === "Tab" && form.current) {
        const buttons = [...form.current.querySelectorAll<HTMLButtonElement>("button")];
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (!form.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div
      className="view-chooser fixed inset-0 z-50 items-end justify-center bg-black/55 p-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) keepSimple();
      }}
    >
      <ViewForm formRef={form} role="dialog" aria-modal="true" aria-labelledby="choose-title" aria-describedby="choose-note" className="sheet-in max-h-full w-full max-w-[600px] overflow-y-auto rounded-card bg-card p-5 shadow-xl sm:p-6">
        <p className="text-sm font-semibold text-brand-text">Welcome to Zolvy</p>
        <h2 id="choose-title" className="mt-1 font-display text-[22px] leading-tight font-bold tracking-tight">How do you want to use Zolvy?</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {CHOICES.map((c) => (
            <ViewButton
              key={c.view}
              view={c.view}
              buttonRef={c.view === "simple" ? simple : undefined}
              className={`press flex h-full min-w-0 flex-col items-start rounded-card border-2 p-4 text-left transition-colors hover:border-brand-text ${c.view === "simple" ? "border-brand-text bg-raised" : "border-line bg-card"}`}
            >
              <span className="flex w-full items-center gap-2.5">
                <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center rounded-full ${c.view === "simple" ? "bg-brand text-white" : "bg-raised text-brand-text"}`}>
                  <c.icon className="size-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-lg font-bold">{c.title}</span>
                  <span className={`block text-[13px] font-semibold ${c.view === "simple" ? "text-up" : "text-muted"}`}>{c.badge}</span>
                </span>
              </span>
              <span className="mt-3 block w-full space-y-1.5 text-sm">
                {c.points.map((p) => (
                  <span key={p} className="flex gap-2">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-text" />
                    <span>{p}</span>
                  </span>
                ))}
              </span>
            </ViewButton>
          ))}
        </div>
        <p id="choose-note" className="mt-4 text-sm text-muted">You can switch any time in the menu or in Settings.</p>
      </ViewForm>
    </div>
  );
}
