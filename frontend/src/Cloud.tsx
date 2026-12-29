import { getApps, initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
} from "firebase/firestore";
import { useState, useEffect } from "react";
type Config = {
  projectId: string;
  apiKey: string;
  appId: string;
  authDomain?: string;
  emulated?: boolean;
};
export function services(config: Config) {
  const existing = getApps()[0];
  const app =
    existing ??
    initializeApp({
      ...config,
      authDomain: config.authDomain || config.projectId + ".firebaseapp.com",
    });
  const auth = getAuth(app),
    db = getFirestore(app);
  if (!existing && config.emulated) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099");
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  return { auth, db };
}
export const observe = onAuthStateChanged;
export function login(config: Config) {
  return signInWithPopup(services(config).auth, new GoogleAuthProvider());
}
export default function Cloud({
  saved,
  restore,
  hi,
  config,
}: {
  saved: string[];
  restore: (numbers: string[]) => void;
  hi: boolean;
  config: Config;
}) {
  const [{ auth, db }] = useState(() => services(config));
  const [user, set] = useState<User | null>(null),
    [msg, note] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => onAuthStateChanged(auth, set), []);
  async function run(mode: string) {
    wait(true);
    note("");
    try {
      if (!user) {
        await signInWithPopup(auth, new GoogleAuthProvider());
        return;
      }
      if (mode === "exit") {
        await signOut(auth);
        return;
      }
      const ref = doc(db, "favourites", user.uid);
      if (mode === "pull") {
        const data = (await getDocFromServer(ref)).data()?.numbers;
        if (!Array.isArray(data)) {
          note(hi ? "कोई बैकअप नहीं" : "No backup found");
          return;
        }
        const combined = [
          ...new Set([
            ...saved,
            ...data.filter((v) => typeof v === "string" && /^\d{5}$/.test(v)),
          ]),
        ];
        if (combined.length > 10) {
          note(
            "A free account can save up to ten trains. Remove some favourites before merging.",
          );
          return;
        }
        restore(combined);
      } else if (
        confirm(
          hi
            ? "क्लाउड बैकअप बदलें?"
            : "Replace your cloud backup with this device’s saved trains?",
        )
      )
        await setDoc(ref, { numbers: saved });
      else return;
      note(hi ? "पूरा हुआ" : "Done");
    } catch {
      note(hi ? "सिंक असफल" : "Account or backup unavailable");
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <p>{user?.displayName}</p>
      {(user
        ? [
            ["push", hi ? "बैकअप लें" : "Back up favourites"],
            ["pull", hi ? "बैकअप मिलाएँ" : "Merge backup"],
            ["exit", hi ? "साइन आउट" : "Sign out"],
          ]
        : [["login", hi ? "Google से साइन इन करें" : "Sign in with Google"]]
      ).map(([key, label]) => (
        <button
          key={key}
          className="row"
          disabled={busy}
          onClick={() => run(key)}
        >
          {label}
        </button>
      ))}
      <p role="status">{msg}</p>
    </section>
  );
}
