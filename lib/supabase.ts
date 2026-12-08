import { createClient, SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  client = createClient(url, key);
  return client;
}

export interface Car {
  id: string;
  make: string;
  model: string;
  year: number;
  type: string;
  price_per_day: number;
  is_available: boolean;
}

export interface Booking {
  id: string;
  car_id: string;
  customer_name: string;
  customer_email: string;
  start_date: string;
  end_date: string;
  total_price: number;
  status: string;
  created_at: string;
}
