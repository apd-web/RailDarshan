import { identify } from "../../backend/beta.mjs";
import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  signInAnonymously,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  setDoc,
  getDocFromServer,
  doc,
  terminate,
} from "firebase/firestore";
import assert from "node:assert/strict";
const app = initializeApp({
  projectId: "demo-raildarshan",
  apiKey: "demo-raildarshan",
});
const auth = getAuth(app),
  db = getFirestore(app);
connectAuthEmulator(auth, "http://127.0.0.1:9099");
connectFirestoreEmulator(db, "127.0.0.1", 8080);
try {
  const { user } = await signInAnonymously(auth);
  assert.equal(
    await identify(await user.getIdToken(), {
      FIREBASE_EMULATORS: "true",
      FIREBASE_API_KEY: "demo-raildarshan",
    }),
    user.uid,
  );
  const ref = doc(db, "favourites", user.uid);
  await setDoc(ref, { numbers: ["12951"] });
  assert.deepEqual((await getDocFromServer(ref)).data().numbers, ["12951"]);
  await assert.rejects(setDoc(ref, { numbers: [], extra: true }), {
    code: "permission-denied",
  });
  await signOut(auth);
  await assert.rejects(getDocFromServer(ref), { code: "permission-denied" });
  await signInAnonymously(auth);
  await assert.rejects(getDocFromServer(ref), { code: "permission-denied" });
  await assert.rejects(setDoc(ref, { numbers: [] }), {
    code: "permission-denied",
  });
  console.log(
    "Owner access, schema, signed-out and cross-account isolation passed",
  );
} finally {
  await terminate(db);
  await deleteApp(app);
}
