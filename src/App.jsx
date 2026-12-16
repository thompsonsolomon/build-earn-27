import React, { useEffect, useMemo, useState } from "react";
import { initializeApp, getApps } from "firebase/app";
import {
  getFirestore, collection, doc, getDocs, query, where, onSnapshot,
  serverTimestamp, runTransaction, setDoc, updateDoc, increment,
} from "firebase/firestore";
import {
  Trophy, Users, CalendarDays, Plus, X, Phone, MessageCircle, Bell,
  LoaderCircle, Search, LogOut, House, ListChecks, ShieldCheck, Flame,
} from "lucide-react";

// ============ 1. FIREBASE: paste your config here ============
const firebaseConfig = {
  apiKey: "AIzaSyCvSjpXlv8dKvJp2ELim6HQb1twHQ528_4",
  authDomain: "ascendprospectingtracker.firebaseapp.com",
  projectId: "ascendprospectingtracker",
  storageBucket: "ascendprospectingtracker.firebasestorage.app",
  messagingSenderId: "724787564489",
  appId: "1:724787564489:web:9536209c91f6740136a218",
  measurementId: "G-PT5RDE54HR"
};
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const db = getFirestore(app);

// ============ 2. PROGRAM CONFIG ============
const BID = "build-and-earn-2026";
const START = Date.UTC(2026, 11, 14); // 14 Dec 2026
const TOTAL = 50;                     // ends 1 Feb 2027
// Leaders who can see every prospect. Lowercase full names, as registered.
const ADMINS = ["your full name"];
const STATUSES = ["New", "Contacted", "Invited", "Visited", "Joined", "Not Interested"];
const STATUS_STYLE = {
  New: "bg-stone-200 text-stone-700",
  Contacted: "bg-sky-100 text-sky-800",
  Invited: "bg-amber-100 text-amber-800",
  Visited: "bg-violet-100 text-violet-800",
  Joined: "bg-emerald-100 text-emerald-800",
  "Not Interested": "bg-rose-100 text-rose-700",
};
const QUOTES = [
  "It always seems impossible until it's done. Nelson Mandela",
  "Success is the sum of small efforts, repeated day in and day out. Robert Collier",
  "Well done is better than well said. Benjamin Franklin",
  "Energy and persistence conquer all things. Benjamin Franklin",
  "Great things are done by a series of small things brought together. Vincent van Gogh",
];

// ============ 3. HELPERS ============
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
const dayNumber = () => Math.floor((Date.parse(today() + "T00:00:00Z") - START) / 864e5) + 1;
const normName = (n) => n.trim().toLowerCase().replace(/\s+/g, " ");
// 0801 234 5678, +234 801 234 5678 and 801-234-5678 all become 08012345678
const normPhone = (p) => {
  let d = p.replace(/\D/g, "");
  if (d.startsWith("234") && d.length === 13) d = "0" + d.slice(3);
  if (d.length === 10) d = "0" + d;
  return d;
};
const waLink = (p) => `https://wa.me/234${p.slice(1)}`;
const fmtDate = (ts) => (ts?.toDate ? ts.toDate().toLocaleDateString("en-NG", { day: "numeric", month: "short" }) : "");
const hashPin = async (pin) => {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pin));
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
};
const points = (p) => (p.added || 0) + (p.visited || 0) * 3 + (p.joined || 0) * 10;
const flags = (s) => [s === "Visited" || s === "Joined" ? 1 : 0, s === "Joined" ? 1 : 0];
const input = "w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20";
const btn = "rounded-xl bg-[#0B3B2E] px-5 py-3 text-sm font-bold text-white hover:bg-[#145240] disabled:opacity-60";

// ============ 4. LOGIN ============
function Login({ onDone }) {
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", pin: "", confirm: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!f.name.trim()) return setErr("Enter your full name.");
    if (!/^\d{4}$/.test(f.pin)) return setErr("Your PIN must be exactly four digits.");
    if (mode === "new" && f.pin !== f.confirm) return setErr("The two PINs do not match.");
    setBusy(true);
    try {
      const nn = normName(f.name);
      const pinHash = await hashPin(f.pin);
      const snap = await getDocs(query(collection(db, "participants"), where("bootcampId", "==", BID), where("normalizedName", "==", nn)));
      let id;
      if (mode === "new") {
        if (!snap.empty) throw new Error("This name is already registered. Choose Log in.");
        const ref = doc(collection(db, "participants"));
        await setDoc(ref, { bootcampId: BID, fullName: f.name.trim(), normalizedName: nn, pinHash, added: 0, visited: 0, joined: 0, createdAt: serverTimestamp() });
        id = ref.id;
      } else {
        if (snap.empty) throw new Error("Name not found. Choose Join to register.");
        if (snap.docs[0].data().pinHash !== pinHash) throw new Error("Incorrect PIN.");
        id = snap.docs[0].id;
      }
      onDone({ id, name: f.name.trim() });
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B3B2E] p-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl bg-[#FBF8F1] p-6 shadow-2xl">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-[#0B3B2E]">Build and Earn</h1>
          <p className="mt-1 text-sm text-stone-600">50 days to build real income through freelancing and network marketing.</p>
        </div>
        <div className="grid grid-cols-2 rounded-xl bg-stone-200 p-1 text-sm font-bold">
          {[["login", "Log in"], ["new", "Join"]].map(([m, l]) => (
            <button type="button" key={m} onClick={() => setMode(m)} className={`rounded-lg py-2.5 ${mode === m ? "bg-white shadow-sm" : "text-stone-500"}`}>{l}</button>
          ))}
        </div>
        <input className={input} placeholder="Full name" value={f.name} onChange={(e) => set("name", e.target.value)} />
        <input className={input} type="password" inputMode="numeric" placeholder="4-digit PIN" value={f.pin} onChange={(e) => set("pin", e.target.value.replace(/\D/g, "").slice(0, 4))} />
        {mode === "new" && (
          <input className={input} type="password" inputMode="numeric" placeholder="Confirm PIN" value={f.confirm} onChange={(e) => set("confirm", e.target.value.replace(/\D/g, "").slice(0, 4))} />
        )}
        {err && <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{err}</p>}
        <button disabled={busy} className={`${btn} flex w-full items-center justify-center gap-2`}>
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
          {mode === "new" ? "Create my account" : "Log in"}
        </button>
      </form>
    </div>
  );
}

// ============ 5. PROSPECT LIST ============
function ProspectList({ items, showOwner }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All");
  const t = today();
  const shown = items.filter((p) =>
    (status === "All" || p.status === status) &&
    `${p.name} ${p.phone} ${p.info} ${p.ownerName}`.toLowerCase().includes(q.toLowerCase())
  );
  const due = items.filter((p) => p.followUp && p.followUp <= t && !["Joined", "Not Interested"].includes(p.status));

  return (
    <div className="space-y-4">
      {due.length > 0 && !showOwner && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-bold">{due.length} follow-up{due.length > 1 ? "s" : ""} due today</p>
          <p className="mt-1 text-xs">{due.map((p) => p.name).join(", ")}</p>
        </div>
      )}
      <div className="relative">
        <Search className="absolute left-3 top-3.5 h-4 w-4 text-stone-400" />
        <input className={`${input} pl-9`} placeholder="Search name, phone or notes" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {["All", ...STATUSES].map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${status === s ? "bg-[#0B3B2E] text-white" : "bg-white text-stone-600"}`}>{s}</button>
        ))}
      </div>
      {shown.length === 0 && <p className="py-10 text-center text-sm text-stone-500">No prospects here yet. Add your first one with the + button.</p>}
      {shown.map((p) => (
        <div key={p.id} className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-bold">{p.name}</p>
              <p className="text-xs text-stone-500">{p.phone}{showOwner && ` · added by ${p.ownerName}`}</p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLE[p.status]}`}>{p.status}</span>
          </div>
          {p.info && <p className="mt-2 text-sm text-stone-600">{p.info}</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <select className={`${input} !py-2 text-xs`} value={p.status} onChange={(e) => setStatusFor(p, e.target.value)}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <input type="date" className={`${input} !py-2 text-xs`} value={p.followUp || ""} onChange={(e) => updateDoc(doc(db, "prospects", p.id), { followUp: e.target.value })} />
          </div>
          <div className="mt-3 flex gap-2">
            <a href={`tel:${p.phone}`} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-stone-100 py-2.5 text-xs font-bold"><Phone className="h-4 w-4" />Call</a>
            <a href={waLink(p.phone)} target="_blank" rel="noreferrer" className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-100 py-2.5 text-xs font-bold text-emerald-800"><MessageCircle className="h-4 w-4" />WhatsApp</a>
          </div>
        </div>
      ))}
    </div>
  );
}

// Moves a prospect to a new status and keeps the owner's leaderboard counters in step
async function setStatusFor(p, status) {
  const [a, b] = flags(p.status), [c, d] = flags(status);
  await runTransaction(db, async (tx) => {
    tx.update(doc(db, "prospects", p.id), { status });
    if (a !== c || b !== d) tx.update(doc(db, "participants", p.ownerId), { visited: increment(c - a), joined: increment(d - b) });
  });
}

// ============ 6. ADD PROSPECT MODAL ============
function AddProspect({ me, onClose, onResult }) {
  const [f, setF] = useState({ name: "", phone: "", info: "", followUp: "" });
  const [err, setErr] = useState("");
  const [dup, setDup] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setDup(null);
    const phone = normPhone(f.phone);
    if (!f.name.trim()) return setErr("Enter the prospect's name.");
    if (phone.length !== 11) return setErr("Enter a valid 11-digit phone number.");
    setBusy(true);
    try {
      // The phone number is the document ID, so two people can never save the same prospect.
      const ref = doc(db, "prospects", `${BID}_${phone}`);
      const res = await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists()) {
          const d = snap.data();
          if (d.ownerId !== me.id)
            tx.set(doc(collection(db, "notifications")), {
              bootcampId: BID, toId: d.ownerId, read: false, createdAt: serverTimestamp(),
              text: `${me.name} tried to add your prospect ${d.name} (${phone}).`,
            });
          return { dup: d };
        }
        tx.set(ref, {
          bootcampId: BID, name: f.name.trim(), phone, info: f.info.trim(), followUp: f.followUp,
          status: "New", ownerId: me.id, ownerName: me.name, createdAt: serverTimestamp(),
        });
        tx.update(doc(db, "participants", me.id), { added: increment(1) });
        return { dup: null };
      });
      if (res.dup) setDup(res.dup);
      else { onResult(`${f.name.trim()} added.`); onClose(); }
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-5" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-[#FBF8F1] p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black">Add a prospect</h2>
          <button type="button" onClick={onClose} className="rounded-full bg-stone-200 p-2"><X className="h-4 w-4" /></button>
        </div>
        <input className={input} placeholder="Prospect's full name" value={f.name} onChange={(e) => set("name", e.target.value)} />
        <input className={input} inputMode="tel" placeholder="Phone number" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
        <textarea className={input} rows={3} placeholder="What do you know about them? (job, interest, best time to call)" value={f.info} onChange={(e) => set("info", e.target.value)} />
        <label className="block text-xs font-bold text-stone-600">Follow up on (optional)
          <input type="date" className={`${input} mt-1`} value={f.followUp} onChange={(e) => set("followUp", e.target.value)} />
        </label>
        {dup && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-bold">Already on the list</p>
            <p className="mt-1 text-xs">{dup.name} was added by {dup.ownerId === me.id ? "you" : dup.ownerName} on {fmtDate(dup.createdAt)}. {dup.ownerId !== me.id && `${dup.ownerName} has been notified.`}</p>
          </div>
        )}
        {err && <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{err}</p>}
        <button disabled={busy} className={`${btn} flex w-full items-center justify-center gap-2`}>
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}Save prospect
        </button>
      </form>
    </div>
  );
}

// ============ 7. MAIN APP ============
export default function App() {
  const [me, setMe] = useState(() => {
    try { return JSON.parse(localStorage.getItem("bne_user")); } catch { return null; }
  });
  const [tab, setTab] = useState("home");
  const [people, setPeople] = useState([]);
  const [prospects, setProspects] = useState([]);
  const [notes, setNotes] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState("");

  const isAdmin = !!me && ADMINS.includes(normName(me.name));
  const day = dayNumber();
  const live = day >= 1 && day <= TOTAL;

  const login = (u) => { try { localStorage.setItem("bne_user", JSON.stringify(u)); } catch {} setMe(u); };
  const logout = () => { try { localStorage.removeItem("bne_user"); } catch {} setMe(null); setTab("home"); };

  useEffect(() => {
    if (!me) return;
    const snap = (setter) => (s) => setter(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    const pq = isAdmin
      ? query(collection(db, "prospects"), where("bootcampId", "==", BID))
      : query(collection(db, "prospects"), where("bootcampId", "==", BID), where("ownerId", "==", me.id));
    const subs = [
      onSnapshot(query(collection(db, "participants"), where("bootcampId", "==", BID)), snap(setPeople)),
      onSnapshot(pq, snap(setProspects)),
      onSnapshot(query(collection(db, "notifications"), where("bootcampId", "==", BID), where("toId", "==", me.id)), snap(setNotes)),
    ];
    return () => subs.forEach((u) => u());
  }, [me, isAdmin]);

  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(""), 2500); return () => clearTimeout(t); } }, [toast]);

  const mine = useMemo(() => prospects.filter((p) => p.ownerId === me?.id), [prospects, me]);
  const ranked = useMemo(() => {
    const r = people.map((p) => ({ ...p, pts: points(p) })).sort((a, b) => b.pts - a.pts);
    let prev = null, rank = 0;
    return r.map((p, i) => { if (p.pts !== prev) { rank = i + 1; prev = p.pts; } return { ...p, rank }; });
  }, [people]);

  if (!me) return <Login onDone={login} />;

  const unread = notes.filter((n) => !n.read).length;
  const t = today();
  const dueCount = mine.filter((p) => p.followUp && p.followUp <= t && !["Joined", "Not Interested"].includes(p.status)).length;
  const count = (s) => mine.filter((p) => p.status === s).length;
  const joined = count("Joined");
  const rate = mine.length ? Math.round((joined / mine.length) * 100) : 0;
  const quote = QUOTES[[...t].reduce((a, c) => a + c.charCodeAt(0), 0) % QUOTES.length];

  const tabs = [
    { id: "home", label: "Home", icon: House },
    { id: "prospects", label: "Prospects", icon: ListChecks },
    { id: "alerts", label: "Alerts", icon: Bell, badge: unread },
    ...(isAdmin ? [{ id: "team", label: "Team", icon: ShieldCheck }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#F1EEE5] pb-24 text-stone-900">
      <div className="mx-auto max-w-2xl px-4 pt-5">
        <header className="mb-5 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black tracking-tight text-[#0B3B2E]">Build and Earn</h1>
            <p className="text-xs text-stone-500">Hi {me.name.split(" ")[0]}</p>
          </div>
          <button onClick={logout} className="rounded-full bg-white p-2.5 shadow-sm" aria-label="Log out"><LogOut className="h-4 w-4" /></button>
        </header>

        {tab === "home" && (
          <div className="space-y-5">
            <section className="rounded-3xl bg-[#0B3B2E] p-6 text-white">
              <p className="text-sm text-emerald-200">
                {day < 1 ? `Starts in ${1 - day} day${1 - day > 1 ? "s" : ""}` : day > TOTAL ? "Program complete" : `${TOTAL - day} days left`}
              </p>
              <p className="mt-1 text-5xl font-black tracking-tight">{live ? `Day ${day}` : day < 1 ? "14 Dec" : "Done"}<span className="text-xl font-bold text-amber-300"> / {TOTAL}</span></p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-amber-300" style={{ width: `${Math.min(100, Math.max(0, (day / TOTAL) * 100))}%` }} />
              </div>
              <p className="mt-3 flex items-center gap-2 text-xs text-white/70"><CalendarDays className="h-4 w-4" />14 Dec 2026 to 1 Feb 2027</p>
            </section>

            <section className="grid grid-cols-3 gap-2">
              {[["Prospects", mine.length], ["Invited", count("Invited")], ["Visited", count("Visited") + joined], ["Joined", joined], ["Conversion", `${rate}%`], ["Due today", dueCount]].map(([l, v]) => (
                <div key={l} className="rounded-2xl bg-white p-3 shadow-sm">
                  <p className="text-2xl font-black">{v}</p>
                  <p className="text-[11px] text-stone-500">{l}</p>
                </div>
              ))}
            </section>

            <section className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2"><Trophy className="h-5 w-5 text-amber-500" /><h2 className="font-black">Leaderboard</h2></div>
              <p className="mb-3 text-[11px] text-stone-500">1 point per prospect added, 3 per office visit, 10 per person who joins.</p>
              {ranked.map((p) => (
                <div key={p.id} className={`flex items-center gap-3 border-t border-stone-100 py-2.5 ${p.id === me.id ? "font-bold text-emerald-800" : ""}`}>
                  <span className="w-6 text-center text-sm font-black">{p.rank <= 3 ? ["🥇", "🥈", "🥉"][p.rank - 1] : p.rank}</span>
                  <span className="flex-1 truncate text-sm">{p.fullName}</span>
                  <span className="text-[11px] text-stone-500">{p.joined || 0} joined</span>
                  <span className="w-12 text-right text-sm font-black">{p.pts}</span>
                </div>
              ))}
              {ranked.length === 0 && <p className="py-4 text-center text-sm text-stone-500">Loading the team...</p>}
            </section>

            <section className="rounded-2xl bg-amber-100 p-5">
              <Flame className="mb-2 h-5 w-5 text-amber-700" />
              <p className="font-bold leading-snug">{quote}</p>
            </section>
          </div>
        )}

        {tab === "prospects" && <ProspectList items={mine} />}
        {tab === "team" && isAdmin && <ProspectList items={prospects} showOwner />}

        {tab === "alerts" && (
          <div className="space-y-3">
            {notes.length === 0 && <p className="py-10 text-center text-sm text-stone-500">No alerts. You will see a message here if someone tries to add a prospect you already added.</p>}
            {[...notes].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).map((n) => (
              <div key={n.id} className={`rounded-2xl p-4 text-sm ${n.read ? "bg-white" : "border border-amber-300 bg-amber-50"}`}>
                <p>{n.text}</p>
                <div className="mt-2 flex items-center justify-between text-xs text-stone-500">
                  <span>{fmtDate(n.createdAt)}</span>
                  {!n.read && <button className="font-bold text-emerald-800" onClick={() => updateDoc(doc(db, "notifications", n.id), { read: true })}>Mark as read</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {(tab === "prospects" || tab === "home") && (
        <button onClick={() => setShowAdd(true)} className="fixed bottom-20 right-4 z-40 flex items-center gap-2 rounded-full bg-amber-400 px-5 py-4 text-sm font-black text-[#0B3B2E] shadow-xl">
          <Plus className="h-5 w-5" />Add prospect
        </button>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl">
          {tabs.map((x) => (
            <button key={x.id} onClick={() => setTab(x.id)} className={`relative flex flex-1 flex-col items-center gap-1 py-3 text-[11px] font-bold ${tab === x.id ? "text-[#0B3B2E]" : "text-stone-400"}`}>
              <x.icon className="h-5 w-5" />{x.label}
              {x.badge > 0 && <span className="absolute right-1/4 top-1.5 rounded-full bg-rose-600 px-1.5 text-[10px] text-white">{x.badge}</span>}
            </button>
          ))}
        </div>
      </nav>

      {showAdd && <AddProspect me={me} onClose={() => setShowAdd(false)} onResult={setToast} />}
      {toast && <div className="fixed bottom-36 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#0B3B2E] px-5 py-3 text-sm font-bold text-white shadow-xl">{toast}</div>}
    </div>
  );
}