import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
export type Config = {
  projectId: string;
  apiKey: string;
  appId: string;
  authDomain?: string;
  emulated?: boolean;
};
export type Access = {
  plan: { id: string; daily: number; saved: number };
  day: string;
  used: number;
  remaining: number;
  admin: boolean;
};
let current: User | null = null;
let ready: Promise<unknown> | undefined;
let session: Promise<void> | undefined;
export async function trackingHeaders() {
  // Let the health update start both Firebase and the guest cookie request.
  await Promise.resolve();
  await session;
  return headers();
}
export async function headers() {
  if (ready) await ready;
  return current
    ? { Authorization: "Bearer " + (await current.getIdToken()) }
    : ({} as Record<string, string>);
}
export async function api<T>(
  endpoint: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const res = await fetch("/api/v1/" + endpoint, {
    method,
    headers: {
      ...(await headers()),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) throw Error("Request failed");
  return res.json();
}
export function useAccount(
  config: Config | undefined,
  day: string,
  loading: boolean,
) {
  const [user, set] = useState<User | null>(null);
  const [access, update] = useState<Access>();
  const [error, report] = useState("");
  useEffect(() => {
    if (!config) return;
    let off: (() => void) | undefined,
      ended = false;
    ready = import("./Cloud")
      .then(async (m) => {
        const { auth } = m.services(config);
        await auth.authStateReady();
        if (ended) return;
        current = auth.currentUser;
        off = m.observe(auth, (u) => {
          if (current?.uid !== u?.uid) {
            update(undefined);
            window.dispatchEvent(new Event("rd-auth"));
          }
          current = u;
          set(u);
        });
      })
      .catch(() => report("Sign-in unavailable"));
    return () => {
      ended = true;
      off?.();
    };
  }, [config]);
  useEffect(() => {
    if (loading) return;
    let disposed = false;
    const refresh = () =>
      api<Access>("me")
        .then((r) => {
          if (
            !disposed &&
            r?.plan &&
            ["guest", "free"].includes(r.plan.id) &&
            Number.isInteger(r.remaining)
          )
            update(r);
        })
        .catch(() => {});
    session = refresh();
    window.addEventListener("rd-usage", refresh);
    return () => {
      disposed = true;
      window.removeEventListener("rd-usage", refresh);
    };
  }, [user, day, config, loading]);
  async function login() {
    if (!config) {
      report(
        "Sign-in unavailable. Check your connection and Firebase settings.",
      );
      return;
    }
    try {
      report("");
      await (await import("./Cloud")).login(config);
    } catch {
      report("Google sign-in did not finish. Try again.");
    }
  }
  return { access, user, login, error, configured: !!config, loading };
}
export type Account = ReturnType<typeof useAccount>;

export function useRecent(account: Account, train?: string) {
  const uid = account.user?.uid;
  const [entries, set] = useState<{ owner?: string; numbers: string[] }>({
    numbers: [],
  });
  const [error, report] = useState("");
  useEffect(() => {
    let active = true;
    report("");
    if (uid) {
      api<string[]>("me/history", train ? { train } : undefined)
        .then((numbers) => {
          if (active) set({ owner: uid, numbers });
        })
        .catch(() => {
          if (active) report("History sync unavailable");
        });
    } else if (
      !account.loading &&
      (!account.configured || account.access?.plan.id === "guest")
    ) {
      try {
        let numbers: string[] = JSON.parse(
          localStorage.getItem("rd-recent") || "[]",
        );
        if (train) {
          numbers = [train, ...numbers.filter((n) => n !== train)].slice(0, 8);
          localStorage.setItem("rd-recent", JSON.stringify(numbers));
        }
        set({ numbers });
      } catch {}
    }
    return () => {
      active = false;
    };
  }, [
    uid,
    train,
    account.configured,
    account.access?.plan.id === "guest",
    account.loading,
  ]);
  async function clear() {
    try {
      if (uid) await api("me/history", {}, "DELETE");
      else localStorage.removeItem("rd-recent");
      set({ owner: uid, numbers: [] });
    } catch {
      report("Could not clear history");
    }
  }
  return {
    numbers: entries.owner === uid ? entries.numbers : [],
    clear,
    error,
  };
}
