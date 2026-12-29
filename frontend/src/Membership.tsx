import { useState, useEffect } from "react";
import {
  Check,
  ArrowRight,
  Ticket,
  Trash2,
  Crown,
  Users,
  Download,
} from "lucide-react";
import { api, type Account } from "./access";
import type { Network } from "./engine";
import { date } from "./engine";

type Plan = {
  id: string;
  price: number;
  daily: number;
  saved: number;
  seats: number;
  monitors: number;
  waitlist?: boolean;
};
export function Pricing({ account }: { account: Account }) {
  const [plans, set] = useState<Plan[]>([]),
    [selected, choose] = useState(""),
    [status, note] = useState(""),
    [failed, fail] = useState(false);
  useEffect(() => {
    api<{ plans: Plan[] }>("plans")
      .then((v) => set(v.plans.filter((p) => p.id !== "guest")))
      .catch(() => fail(true));
  }, []);
  return (
    <div className="member">
      <div className="eyebrow">RAILDARSHAN MEMBERSHIP</div>
      <h1>Travel at your own pace</h1>
      <p>
        Explore the free beta today. Paid plans and live tracking are on the
        waitlist. No card or payment required.
      </p>
      {failed && (
        <p role="alert">Plans unavailable. Check your connection and reload.</p>
      )}
      <div className="offers">
        {plans.map((p) => (
          <section className={"offer " + p.id} key={p.id}>
            {p.id === "team" ? (
              <Users />
            ) : p.id === "pro" ? (
              <Crown />
            ) : (
              <Ticket />
            )}
            <h2>{p.id}</h2>
            <strong>₹{p.price}</strong> / month
            <p>
              {p.seats > 1 ? "Shared across five seats" : "Individual account"}
            </p>
            {[
              "Unlimited timetable searches",
              "Interactive simulation map",
              p.saved + " saved trains",
              p.daily + " live journeys/day at launch",
              p.monitors + " monitored at once at launch",
              p.id === "team"
                ? "Roles, watchlists and reports"
                : p.id === "pro"
                  ? "Arrival alerts and insights"
                  : "Cloud favourites",
            ].map((v) => (
              <div key={v}>
                <Check />
                {v}
              </div>
            ))}
            <button
              className="primary"
              disabled={!p.waitlist && !!account.user}
              onClick={() => {
                if (!p.waitlist) return account.login();
                choose(p.id);
                note("");
              }}
            >
              {p.waitlist
                ? "Join " + p.id + " waitlist"
                : account.user
                  ? "Current plan"
                  : "Sign in for free"}
              <ArrowRight />
            </button>
          </section>
        ))}
      </div>
      {selected && (
        <form
          className="join"
          key={selected}
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            note("Saving…");
            try {
              await api("waitlist", {
                email: fields.get("email"),
                plan: selected,
                consent: true,
              });
              note("You’re on the " + selected + " waitlist.");
            } catch {
              note("Could not join. Verify your email and try again.");
            }
          }}
        >
          <h2>Join the {selected} waitlist</h2>
          <input
            type="email"
            name="email"
            autoFocus
            aria-label="Email address"
            placeholder="you@example.com"
            defaultValue={account.user?.email || ""}
            required
            maxLength={254}
          />
          <label>
            <input type="checkbox" required /> Email me about this plan’s
            launch. My email and plan choice will be stored for this purpose.
          </label>
          <button
            className="primary"
            disabled={status === "Saving…" || status.startsWith("You’re")}
          >
            Join waitlist
          </button>
          <p role="status">{status}</p>
        </form>
      )}
      <p>
        Proposed prices and limits. Guests will get three distinct live journeys
        per IST day. Repeat views of the same departure won’t use another slot.
        After login you get ten in total.
      </p>
    </div>
  );
}
type Entry = { id: string; train: string; taken: string; note: string };
export function Passport({
  account,
  net,
  go,
}: {
  account: Account;
  net: Network;
  go: (p: string) => void;
}) {
  const [list, set] = useState<Entry[]>([]),
    [error, message] = useState(""),
    [n, number] = useState("");
  const today = date(Math.floor((Date.now() / 60000 + 330) / 1440));
  const train = net.trains.find((t) => t.n === n);
  useEffect(() => {
    if (!account.user) return;
    let active = true;
    api<Entry[]>("passport")
      .then((data) => {
        if (active) set(data);
      })
      .catch(() => message("Couldn’t load your trips."));
    return () => {
      active = false;
    };
  }, [account.user]);
  async function edit(data: unknown, method = "POST") {
    try {
      set(await api<Entry[]>("passport", data, method));
      message("");
      number("");
    } catch {
      message("Couldn’t update this journey. Please retry.");
    }
  }
  const km = list.reduce(
    (total, e) => total + (net.trains.find((t) => t.n === e.train)?.km || 0),
    0,
  );
  return (
    <div className="member">
      <div className="eyebrow">YOUR COLLECTION</div>
      <h1>Rail passport</h1>
      <p>Keep a personal record of the full routes you’ve travelled.</p>
      {!account.user ? (
        <button onClick={account.login} className="primary">
          Sign in with Google
        </button>
      ) : (
        <>
          <h2>
            {list.length} trips · {Math.round(km).toLocaleString("en-IN")} route
            km
          </h2>
          <form
            className="join"
            onSubmit={(e) => {
              e.preventDefault();
              if (train)
                edit(Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <input
              placeholder="Train number"
              name="train"
              aria-label="Train number"
              value={n}
              onChange={(e) => number(e.target.value)}
              pattern="[0-9]{5}"
              maxLength={5}
              required
            />
            <input
              name="taken"
              type="date"
              aria-label="Journey date"
              max={today}
              defaultValue={today}
              required
            />
            <input
              name="note"
              placeholder="A memory from your trip (optional)"
              maxLength={400}
            />
            <p>
              {train?.name ??
                (n.length === 5
                  ? "No archive match"
                  : "Enter a five-digit number from the directory.")}
            </p>
            <button className="primary" disabled={!train}>
              Add journey
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          {list.map((e) => (
            <div className="logEntry" key={e.id}>
              <button onClick={() => go("/journey/" + e.train + "/" + e.taken)}>
                <Ticket />
                {e.taken} · {e.train}{" "}
                {net.trains.find((t) => t.n === e.train)?.name}
              </button>
              <button
                aria-label="Remove trip"
                onClick={() => {
                  if (confirm("Remove this trip?"))
                    edit({ id: e.id }, "DELETE");
                }}
              >
                <Trash2 />
              </button>
              <p>{e.note}</p>
            </div>
          ))}
          {!!list.length && (
            <a
              download="rail-passport.json"
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(list, null, 2))
              }
            >
              <Download />
              Export journeys
            </a>
          )}
        </>
      )}
    </div>
  );
}

export function Admin({ account }: { account: Account }) {
  const [data, set] = useState<{
    waitlist: { plan: string; total: number }[];
    today: { unlocked: number; visitors: number };
    pause: boolean;
    audit: { event: string; stamp: string }[];
  }>();
  const [error, note] = useState("");
  const refresh = () =>
    api<NonNullable<typeof data>>("admin/overview")
      .then(set)
      .catch(() => note("Overview unavailable"));
  useEffect(() => {
    if (account.access?.admin) void refresh();
  }, [account.access?.admin]);
  if (!account.access?.admin) return <p>Administrator access required.</p>;
  return (
    <div className="member">
      <h1>Operations</h1>
      <p>{error}</p>
      {data && (
        <>
          <h2>Waitlist</h2>
          {data.waitlist.map((x) => (
            <p key={x.plan}>
              {x.plan} · {x.total}
            </p>
          ))}
          <p>
            Live journeys today · {data.today.unlocked} across{" "}
            {data.today.visitors} visitors
          </p>
          <button
            className="primary"
            onClick={() =>
              api("admin/feature-flags", { paused: !data.pause })
                .then(refresh)
                .catch(() => note("Update failed"))
            }
          >
            {data.pause ? "Remove extra pause" : "Pause provider"}
          </button>
          <p>Server limits still apply. Checkout is disabled.</p>
          {data.audit.map((e, i) => (
            <p key={i}>
              {e.stamp} · {e.event}
            </p>
          ))}
        </>
      )}
    </div>
  );
}
