import { importPKCS8, SignJWT } from "jose";
import { sendEmail } from "@/lib/mail";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 4096;
const INSTALLATION_ID = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const EMAIL = /^[^\s@\x00-\x1f\x7f]+@[^\s@.\x00-\x1f\x7f]+(?:\.[^\s@.\x00-\x1f\x7f]+)+$/;

class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function json(body: object, status: number) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...(status === 429 ? { "Retry-After": "60" } : {}),
    },
  });
}

async function details(request: Request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? "")) {
    throw new RequestError(415, "Expected application/json.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, "Invalid registration request.");

  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new RequestError(413, "Registration request is too large.");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  let body: { installationId?: unknown; email?: unknown } | null;
  try {
    body = JSON.parse(text + decoder.decode());
  } catch {
    throw new RequestError(400, "Invalid registration request.");
  }
  const id = body?.installationId;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (typeof id !== "string" || !INSTALLATION_ID.test(id)) {
    throw new RequestError(400, "Invalid Observer installation ID.");
  }
  if (email.length > 254 || !EMAIL.test(email)) {
    throw new RequestError(400, "Enter a valid email address.");
  }
  return { id, email };
}

export async function POST(request: Request) {
  try {
    const { id, email } = await details(request);
    const origin = process.env.OBSERVER_LICENSE_ISSUER_URL;
    const pemBase64 = process.env.OBSERVER_LICENSE_SIGNING_KEY_B64;
    const from = process.env.OBSERVER_LICENSE_FROM?.trim() || process.env.MAIL_FROM?.trim();
    if (!origin || !pemBase64 || !from || !process.env.RESEND_API_KEY) {
      return json({ error: "The Observer registration service is unavailable." }, 503);
    }
    const url = new URL(origin);
    if (url.protocol !== "https:" || url.origin !== origin) {
      throw new Error("Invalid Observer license issuer origin.");
    }
    const privateKey = await importPKCS8(Buffer.from(pemBase64, "base64").toString("utf8"), "EdDSA");
    const { data: registration, error } = await supabaseAdmin.rpc("reserve_observer_license", {
      installation: id,
      recipient: email,
    }).single<{ status: number; issued_at: string | null; delivery_id: string | null }>();
    if (error || !registration) throw new Error("Could not reserve Observer license delivery.");
    if (registration.status === 429) return json({ error: "Try again later." }, 429);
    if (registration.status === 409) return json({ error: "This installation already has a registered email." }, 409);

    const issuedAt = Date.parse(registration.issued_at ?? "");
    if (registration.status !== 202 || !Number.isFinite(issuedAt) || !registration.delivery_id) {
      throw new Error("Invalid Observer license reservation.");
    }
    const key = await new SignJWT({ edition: "free", email })
      .setProtectedHeader({ alg: "EdDSA", typ: "observer-activation+jwt" })
      .setIssuer(origin)
      .setAudience("next-observer-registration")
      .setSubject(id)
      .setIssuedAt(Math.floor(issuedAt / 1000))
      .sign(privateKey);

    try {
      await sendEmail({
        from,
        to: email,
        subject: "Your free Next Observer activation key",
        text: `Your free activation key\n\n${key}\n\nOpen Observer, paste this key into Activation, then select Activate.\n`,
      }, `observer-license/${registration.delivery_id}`);
    } catch {
      console.error("Observer license delivery failed");
      return json({ error: "The activation email could not be sent." }, 502);
    }
    return json({ sent: true }, 202);
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status);
    console.error("Observer license request failed");
    return json({ error: "Could not process the registration." }, 500);
  }
}
