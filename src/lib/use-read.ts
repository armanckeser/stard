import { useEffect, useState } from "react";

export type Read<T> = { state: "reading" } | { state: "ok"; value: T } | { state: "failed" };

/** One read, started when the component opens. Key the component by what it reads. */
export function useRead<T>(read: () => Promise<T>): Read<T> {
  const [result, setResult] = useState<Read<T>>({ state: "reading" });
  useEffect(() => {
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
  }, []);
  return result;
}
