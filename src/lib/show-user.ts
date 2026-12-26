import { loadUserStars, type LoadedUser } from "./demo-load-user";
import { sameLogin, setShownUser } from "./visitor";

let loading: { login: string; done: Promise<LoadedUser> } | null = null;

/**
 * Swaps the demo to someone's public stars. A second load waits for the first, since both
 * replace the same tables; asking again for the name being loaded joins that load.
 */
export function showUser(login: string, onProgress: (status: string) => void): Promise<LoadedUser> {
  if (loading && sameLogin(loading.login, login)) return loading.done;
  const before = loading?.done.catch(() => undefined) ?? Promise.resolve();
  const done = before.then(() => loadUserStars(login, onProgress)).then((loaded) => {
    setShownUser(login);
    return loaded;
  });
  const current = { login, done };
  loading = current;
  const clear = () => {
    if (loading === current) loading = null;
  };
  done.then(clear, clear);
  return done;
}
