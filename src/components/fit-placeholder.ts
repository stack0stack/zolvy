"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * The longest of the given placeholders that fits on one line of the field, so a narrow phone gets a shorter hint
 * instead of one cut off mid-word. List them longest first. Before the page wakes up the shortest one is shown.
 */
export function useFitPlaceholder(field: RefObject<HTMLInputElement | HTMLTextAreaElement | null>, options: readonly string[]): string {
  const key = options.join("\n");
  const [text, setText] = useState(options[options.length - 1]);
  useEffect(() => {
    const el = field.current;
    const pen = document.createElement("canvas").getContext("2d");
    if (!el || !pen) return;
    const list = key.split("\n");
    const fit = () => {
      const style = getComputedStyle(el);
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 4;
      setText(list.find((t) => pen.measureText(t).width <= room) ?? list[list.length - 1]);
    };
    // The observer also answers once at the start. The web font can arrive later and change the text width, so the
    // hint is measured again whenever a font finishes loading.
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    void document.fonts?.ready.then(fit);
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      watch.disconnect();
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, [field, key]);
  return text;
}
