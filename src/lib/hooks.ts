import { DependencyList, useCallback, useEffect, useRef, useState } from "react";
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null); const [error, setError] = useState(""); const [loading, setLoading] = useState(true);
  const tick = useRef(0); const [n, setN] = useState(0);
  useEffect(() => {
    const id = ++tick.current; setLoading(true); setError("");
    fn().then((d) => { if (id === tick.current) { setData(d); setLoading(false); } })
        .catch((e: Error) => { if (id === tick.current) { setError(e.message || "Something went wrong"); setLoading(false); } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  return { data, setData, error, loading, reload };
}
