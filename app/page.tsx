"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabase, type Booking, type Car } from "@/lib/supabase";

const TYPE_EMOJI: Record<string, string> = {
  MPV: "🚐",
  Hatchback: "🚗",
  Sedan: "🚙",
  SUV: "🚙",
  Van: "🚐",
  Luxury: "🏎️",
};

const TYPE_GRADIENT: Record<string, string> = {
  MPV: "linear-gradient(135deg,#1e3a8a,#2563eb)",
  Hatchback: "linear-gradient(135deg,#065f46,#059669)",
  Sedan: "linear-gradient(135deg,#3730a3,#6366f1)",
  SUV: "linear-gradient(135deg,#7c2d12,#ea580c)",
  Van: "linear-gradient(135deg,#701a75,#c026d3)",
  Luxury: "linear-gradient(135deg,#713f12,#f59e0b)",
};

const rupiah = (n: number) =>
  "Rp" + Math.round(n).toLocaleString("id-ID");

const daysBetween = (a: string, b: string) => {
  const ms = new Date(b).getTime() - new Date(a).getTime();
  return Math.ceil(ms / 86400000);
};

const toLocalISO = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const addDays = (n: number) =>
  toLocalISO(new Date(Date.now() + n * 86400000));

export default function Home() {
  const supabase = useMemo(() => getSupabase(), []);
  const configured = supabase !== null;

  const [pickup, setPickup] = useState(() => addDays(0));
  const [returnDate, setReturnDate] = useState(() => addDays(1));
  const [cars, setCars] = useState<Car[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Car | null>(null);

  const days = daysBetween(pickup, returnDate);
  const rangeValid = days > 0;

  async function load() {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const carsRes = supabase
        .from("cars")
        .select("*")
        .order("price_per_day", { ascending: true });
      const valid = daysBetween(pickup, returnDate) > 0;
      const bookRes = valid
        ? supabase
            .from("bookings")
            .select("*")
            .eq("status", "confirmed")
            .lt("start_date", returnDate)
            .gt("end_date", pickup)
        : Promise.resolve({ data: [], error: null });
      const [carsData, bookData] = await Promise.all([carsRes, bookRes]);
      if (carsData.error) throw new Error(carsData.error.message);
      if (bookData.error) throw new Error((bookData.error as { message: string }).message);
      setCars(carsData.data ?? []);
      setBookings((bookData.data as Booking[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup, returnDate]);

  const bookedIds = useMemo(
    () => new Set(bookings.map((b) => b.car_id)),
    [bookings]
  );

  function changePickup(v: string) {
    setPickup(v);
    if (v && v >= returnDate) setReturnDate(addDaysFrom(v, 1));
  }

  function badgeInfo(car: Car) {
    if (!rangeValid) return { text: "Fix your dates", off: true };
    if (!car.is_available) return { text: "Unavailable", off: true };
    return bookedIds.has(car.id)
      ? { text: "Booked for your dates", off: true }
      : { text: "Available for your dates", off: false };
  }

  const freeCount = cars.filter(
    (c) => c.is_available && !bookedIds.has(c.id)
  ).length;

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">
          <div className="logo">🏁</div>
          <span>
            PitStop <span className="sub">Car Rental</span>
          </span>
        </div>
        <span className="badge">Next.js × Supabase</span>
      </header>

      <section className="hero">
        <h1>Pick your dates, see what&apos;s free</h1>
        <p>
          Choose when you need the car — the fleet updates live with real
          availability for your dates, straight from Supabase.
        </p>
      </section>

      {!configured && (
        <div className="notice">
          <b>Supabase not configured yet.</b>
          <br />
          Create a project at supabase.com, run{" "}
          <code>supabase-schema.sql</code> in its SQL editor, then fill{" "}
          <code>.env.local</code> with{" "}
          <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> and restart the dev
          server.
        </div>
      )}

      {error && <div className="error-box">Supabase error: {error}</div>}

      <div className="datebar">
        <div className="field">
          <label>Pickup date</label>
          <input
            type="date"
            value={pickup}
            min={addDays(0)}
            onChange={(e) => changePickup(e.target.value)}
          />
        </div>
        <div className="field">
          <label>Return date</label>
          <input
            type="date"
            value={returnDate}
            min={pickup}
            onChange={(e) => setReturnDate(e.target.value)}
          />
        </div>
        <div className="summary">
          {rangeValid ? (
            <>
              <b>{days}</b> day{days === 1 ? "" : "s"} ·{" "}
              {loading ? "…" : <><b>{freeCount}</b> of {cars.length} cars free</>}
            </>
          ) : (
            <span style={{ color: "var(--red)" }}>
              Return date must be after pickup
            </span>
          )}
        </div>
      </div>

      {loading && configured ? (
        <div className="empty">Checking availability…</div>
      ) : (
        <div className="grid">
          {cars.map((car) => {
            const badge = badgeInfo(car);
            return (
              <div key={car.id} className="card">
                <div
                  className="visual"
                  style={{
                    background:
                      TYPE_GRADIENT[car.type] ?? TYPE_GRADIENT.Sedan,
                  }}
                >
                  {TYPE_EMOJI[car.type] ?? "🚗"}
                </div>
                <div className="body">
                  <h3>
                    {car.make} {car.model}
                  </h3>
                  <div className="meta">
                    {car.year} · {car.type}
                  </div>
                  <span
                    className={`badge${badge.off ? " unavailable" : ""}`}
                  >
                    {badge.text}
                  </span>
                  <div className="price">
                    {rupiah(car.price_per_day)} <small>/ day</small>
                  </div>
                  <button
                    className="btn"
                    disabled={!rangeValid || !car.is_available || bookedIds.has(car.id)}
                    onClick={() => setSelected(car)}
                  >
                    {badge.off ? "Unavailable" : "Book now"}
                  </button>
                </div>
              </div>
            );
          })}
          {!loading && cars.length === 0 && !error && (
            <div className="empty">
              No cars yet — run <code>supabase-schema.sql</code> to seed the
              fleet.
            </div>
          )}
        </div>
      )}

      {selected && supabase && (
        <BookingModal
          supabase={supabase}
          car={selected}
          pickup={pickup}
          returnDate={returnDate}
          onClose={() => setSelected(null)}
          onBooked={() => {
            setSelected(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function addDaysFrom(iso: string, n: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return toLocalISO(d);
}

function BookingModal({
  supabase,
  car,
  pickup,
  returnDate,
  onClose,
  onBooked,
}: {
  supabase: NonNullable<ReturnType<typeof getSupabase>>;
  car: Car;
  pickup: string;
  returnDate: string;
  onClose: () => void;
  onBooked: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

  const days = daysBetween(pickup, returnDate);
  const total = days > 0 ? days * car.price_per_day : 0;

  async function submit() {
    setError(null);
    if (!name.trim() || !email.includes("@")) {
      setError("Please fill in a valid name and email.");
      return;
    }
    if (days <= 0) {
      setError("Return date must be after the pickup date.");
      return;
    }
    setBusy(true);
    try {
      const { data: overlapping } = await supabase
        .from("bookings")
        .select("id")
        .eq("car_id", car.id)
        .eq("status", "confirmed")
        .lt("start_date", returnDate)
        .gt("end_date", pickup);
      if (overlapping && overlapping.length > 0) {
        setError("This car was just booked for those dates.");
        setBusy(false);
        return;
      }
      const { data, error: err } = await supabase
        .from("bookings")
        .insert({
          car_id: car.id,
          customer_name: name.trim(),
          customer_email: email.trim(),
          start_date: pickup,
          end_date: returnDate,
          total_price: total,
          status: "confirmed",
        })
        .select()
        .single();
      if (err) throw err;
      if (data) setReference(data.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Booking failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {reference ? (
          <div className="success-view">
            <div className="check">✓</div>
            <h2>Booking confirmed!</h2>
            <p>
              Reference: <b className="ref">{reference.slice(0, 8)}</b>
            </p>
            <p>
              {car.make} {car.model} · {pickup} → {returnDate} ·{" "}
              {rupiah(total)}
            </p>
            <div className="actions">
              <button className="btn primary" onClick={onBooked}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <h2>Book this car</h2>
            <div className="car-line">
              {car.make} {car.model} ({car.year}) ·{" "}
              {pickup} → {returnDate} · {days} day{days === 1 ? "" : "s"}
            </div>
            <div className="field">
              <label>Your name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Budi Santoso"
              />
            </div>
            <div className="field">
              <label>Email</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="budi@example.com"
              />
            </div>
            <div className="total">
              <span>
                {rupiah(car.price_per_day)} × {days} day{days === 1 ? "" : "s"}
              </span>
              <b>{rupiah(total)}</b>
            </div>
            {error && (
              <div className="error-box" style={{ margin: "0 0 10px" }}>
                {error}
              </div>
            )}
            <div className="actions">
              <button className="btn ghost" onClick={onClose}>
                Cancel
              </button>
              <button
                className="btn primary"
                disabled={busy}
                onClick={submit}
              >
                {busy ? "Booking…" : "Confirm booking"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
