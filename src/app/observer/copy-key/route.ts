import { createHash } from "node:crypto";

export const runtime = "nodejs";

const script = String.raw`
const key = new URLSearchParams(window.location.hash.slice(1)).get("key");
if (window.location.hash) history.replaceState(null, "", window.location.pathname);
const notice = document.getElementById("copy-status");
const controls = document.getElementById("copy-controls");
const field = document.getElementById("activation-key");
if (key && key.length <= 2048 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) {
  field.value = key;
  controls.hidden = false;
  notice.textContent = "";
  document.getElementById("copy-key").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(key);
      notice.textContent = "Copied. Paste the key into Observer.";
    } catch {
      field.focus();
      field.select();
      notice.textContent = "Copy the selected key, then paste it into Observer.";
    }
  });
} else {
  notice.textContent = "Open the Copy activation key link from your email, or copy the key shown in the message.";
}
`;

const scriptHash = createHash("sha256").update(script).digest("base64");

export function GET() {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <title>Copy your Observer activation key</title>
  <style>
    * { box-sizing: border-box }
    body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: #0b0d0e; color: #f1f3f5; font: 15px/1.5 system-ui, sans-serif }
    main { width: 100%; max-width: 470px }
    header { margin-bottom: 14px; font-size: 13px; font-weight: 600 }
    header span { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 8px; background: #31d9db }
    section { padding: clamp(18px, 5vw, 26px); background: #111416; border: 1px solid #25292c; border-radius: 16px }
    h1 { margin: 0; font-size: 22px; line-height: 1.3; letter-spacing: -.025em }
    p { margin: 8px 0 16px; color: #b1b8bf }
    label { display: block; margin-bottom: 5px; font-size: 13px }
    textarea { display: block; width: 100%; min-height: 115px; padding: 10px 12px; color: inherit; background: #0b0d0e; border: 1px solid #303638; border-radius: 8px; font: 12px/1.6 ui-monospace, Menlo, Consolas, monospace; overflow-wrap: anywhere; resize: vertical }
    button { display: block; padding: 9px 14px; margin-top: 14px; color: #081416; background: #31d9db; border: 0; border-radius: 8px; font: 700 14px/1.5 system-ui, sans-serif; cursor: pointer }
    :focus-visible { outline: 2px solid #31d9db; outline-offset: 3px }
    #copy-status { margin-bottom: 0 }
    #copy-status:empty { margin: 0 }
  </style>
</head>
<body>
  <main>
    <header><span aria-hidden="true"></span>next-observer</header>
    <section>
      <h1>Copy your activation key</h1>
      <div id="copy-controls" hidden>
        <p>Paste this key into the Activation screen in Observer.</p>
        <label for="activation-key">Activation key</label>
        <textarea id="activation-key" readonly spellcheck="false"></textarea>
        <button id="copy-key" type="button">Copy key</button>
      </div>
      <p id="copy-status" role="status">Copy the activation key directly from your email.</p>
    </section>
  </main>
  <script>${script}</script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": `default-src 'none'; script-src 'sha256-${scriptHash}'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
    },
  });
}
