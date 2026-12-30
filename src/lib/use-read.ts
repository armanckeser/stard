import { useEffect, useState } from "react";
import { useDrawn } from "./drawn";

export type Read<T> = { state: "reading" } | { state: "ok"; value: T } | { state: "failed" };

/** One read, started when the component opens. Key the component by what it reads. A drawn screen reads nothing: the visitor may be someone else. */
export function useRead<T>(read: () => Promise<T>): Read<T> {
  const [result, setResult] = useState<Read<T>>({ state: "reading" });
  const drawn = useDrawn();
  useEffect(() => {
    if (drawn) return;
    let live = true;
    read().then(
      (value) => live && setResult({ state: "ok", value }),
      () => live && setResult({ state: "failed" }),
    );
    return () => {
      live = false;
    };
    // The component is keyed by what it reads, so each read runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn]);
  return result;
}
