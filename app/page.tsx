"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabase, type Car } from "@/lib/supabase";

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

export default function Home() {
  const supabase = useMemo(() => getSupabase(), []);
  const configured = supabase !== null;

  const [cars, setCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Car | null>(null);

  async function loadCars() {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("cars")
      .select("*")
      .order("price_per_day", { ascending: true });
    if (err) setError(err.message);
    else setCars(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadCars();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        <h1>Rent a car in minutes</h1>
        <p>
          Browse our fleet and book instantly. All data lives in Supabase —
          cars and bookings are stored in its Postgres database.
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

      {loading && configured ? (
        <div className="empty">Loading cars…</div>
      ) : (
        <div className="grid">
          {cars.map((car) => (
            <div key={car.id} className="card">
              <div
                className="visual"
                style={{
                  background: TYPE_GRADIENT[car.type] ?? TYPE_GRADIENT.Sedan,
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
                  className={`badge${car.is_available ? "" : " unavailable"}`}
                >
                  {car.is_available ? "Available" : "Fully booked"}
                </span>
                <div className="price">
                  {rupiah(car.price_per_day)}{" "}
                  <small>/ day</small>
                </div>
                <button
                  className="btn"
                  disabled={!car.is_available}
                  onClick={() => setSelected(car)}
                >
                  {car.is_available ? "Book now" : "Unavailable"}
                </button>
              </div>
            </div>
          ))}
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
          onClose={() => setSelected(null)}
          onBooked={() => {
            setSelected(null);
            loadCars();
          }}
        />
      )}
    </div>
  );
}

function BookingModal({
  supabase,
  car,
  onClose,
  onBooked,
}: {
  supabase: NonNullable<ReturnType<typeof getSupabase>>;
  car: Car;
  onClose: () => void;
  onBooked: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

  const days = daysBetween(start, end);
  const total = days > 0 ? days * car.price_per_day : 0;

  async function submit() {
    setError(null);
    if (!name.trim() || !email.includes("@")) {
      setError("Please fill in a valid name and email.");
      return;
    }
    if (days <= 0) {
      setError("End date must be after the start date.");
      return;
    }
    setBusy(true);
    try {
      const { data: overlapping } = await supabase
        .from("bookings")
        .select("id")
        .eq("car_id", car.id)
        .eq("status", "confirmed")
        .lt("start_date", end)
        .gt("end_date", start);
      if (overlapping && overlapping.length > 0) {
        setError("This car is already booked for those dates.");
        setBusy(false);
        return;
      }
      const { data, error: err } = await supabase
        .from("bookings")
        .insert({
          car_id: car.id,
          customer_name: name.trim(),
          customer_email: email.trim(),
          start_date: start,
          end_date: end,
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
              {car.make} {car.model} · {start} → {end} · {rupiah(total)}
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
              {rupiah(car.price_per_day)}/day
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
            <div className="row2">
              <div className="field">
                <label>Pickup date</label>
                <input
                  type="date"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Return date</label>
                <input
                  type="date"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </div>
            </div>
            <div className="total">
              <span>
                {rupiah(car.price_per_day)} × {Math.max(days, 0)} day
                {days === 1 ? "" : "s"}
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
