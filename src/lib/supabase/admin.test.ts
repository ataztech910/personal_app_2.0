import { afterEach, expect, it, vi } from "vitest";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.resetAllMocks();
});

it("imports without credentials and only rejects when a request needs Supabase", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", undefined);

  const { getSupabaseAdmin } = await import("./admin");
  expect(createClient).not.toHaveBeenCalled();
  expect(() => getSupabaseAdmin()).toThrow("Supabase admin requires");
});

it("reuses the configured server client when the database is needed", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://preview.example.test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture");
  const fixture = {};
  createClient.mockReturnValue(fixture);

  const { getSupabaseAdmin } = await import("./admin");
  expect(createClient).not.toHaveBeenCalled();
  expect(getSupabaseAdmin()).toBe(fixture);
  expect(getSupabaseAdmin()).toBe(fixture);
  expect(createClient).toHaveBeenCalledExactlyOnceWith(
    "https://preview.example.test",
    "fixture",
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
});
