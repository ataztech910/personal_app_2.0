import { generateKeyPairSync, randomUUID } from "node:crypto";
import { jwtVerify } from "jose";
import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const { reserve, sendEmail } = vi.hoisted(() => ({ reserve: vi.fn(), sendEmail: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  getSupabaseAdmin: () => ({ rpc: (...args: unknown[]) => ({ single: () => reserve(...args) }) }),
}));
vi.mock("@/lib/mail", () => ({ sendEmail }));

const origin = "https://observer.example.test";
const email = "owner@example.test";
const installationId = randomUUID();
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const issued = new Date();
const deliveryId = randomUUID();

function configure() {
  vi.stubEnv("OBSERVER_LICENSE_ISSUER_URL", origin);
  vi.stubEnv("OBSERVER_LICENSE_SIGNING_KEY_B64", Buffer.from(privateKey.export({ format: "pem", type: "pkcs8" })).toString("base64"));
  vi.stubEnv("OBSERVER_LICENSE_FROM", "");
  vi.stubEnv("MAIL_FROM", "observer@example.test");
  vi.stubEnv("RESEND_API_KEY", "fixture");
}

function request(body: string) {
  return new Request(origin + "/v1/registrations", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("emails an activation key compatible with Observer and keeps the key out of the HTTP response", async () => {
  configure();
  reserve.mockResolvedValue({
    data: { status: 202, issued_at: issued.toISOString(), delivery_id: deliveryId },
  });
  const result = await POST(request(JSON.stringify({ installationId, email: email.toUpperCase() })));
  expect(result.status).toBe(202);
  expect(await result.json()).toEqual({ sent: true });
  expect(reserve).toHaveBeenCalledWith("reserve_observer_license", {
    installation: installationId,
    recipient: email,
  });
  expect(sendEmail).toHaveBeenCalledTimes(1);
  const [message, idempotencyKey] = sendEmail.mock.calls[0];
  expect(message.to).toBe(email);
  expect(message.from).toBe("observer@example.test");
  expect(idempotencyKey).toBe(`observer-license/${deliveryId}`);
  const key = message.text.split("\n\n")[1];
  const href = message.html.match(/<a href="([^"]+)"/)?.[1];
  expect(href).toBeTruthy();
  const copyUrl = new URL(href!);
  expect(copyUrl.origin).toBe(origin);
  expect(copyUrl.pathname).toBe("/observer/copy-key");
  expect(copyUrl.search).toBe("");
  expect(new URLSearchParams(copyUrl.hash.slice(1)).get("key")).toBe(key);
  expect(message.html).toContain(key);
  const { payload } = await jwtVerify(key, publicKey, {
    issuer: origin,
    audience: "next-observer-registration",
    subject: installationId,
    algorithms: ["EdDSA"],
    typ: "observer-activation+jwt",
    requiredClaims: ["iat"],
  });
  expect(payload).toMatchObject({ edition: "free", email, iat: Math.floor(issued.getTime() / 1000) });
});

it("rejects oversized requests and sends no email when the database rate limit applies", async () => {
  configure();
  const oversized = await POST(request(JSON.stringify({ installationId, email, extra: "x".repeat(4096) })));
  expect(oversized.status).toBe(413);
  expect(reserve).not.toHaveBeenCalled();

  reserve.mockResolvedValue({ data: { status: 429, issued_at: null, delivery_id: null } });
  const throttled = await POST(request(JSON.stringify({ installationId, email })));
  expect(throttled.status).toBe(429);
  expect(throttled.headers.get("Retry-After")).toBe("60");
  expect(sendEmail).not.toHaveBeenCalled();
});
