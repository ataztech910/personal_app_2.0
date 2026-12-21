const subject = "Your free Next Observer activation key";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]!);
}

export function observerActivationEmail(issuer: string, key: string) {
  const copyUrl = new URL("/observer/copy-key", issuer);
  copyUrl.hash = new URLSearchParams({ key }).toString();
  const link = escapeHtml(copyUrl.href);
  const displayKey = escapeHtml(key);

  return {
    subject,
    text: `Your free activation key\n\n${key}\n\nOpen Observer, paste this key into Activation, then select Activate.\n\nCopy in your browser: ${copyUrl.href}\n`,
    html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <title>${subject}</title>
</head>
<body style="margin:0;background:#0b0d0e;color:#f1f3f5;font-family:-apple-system,BlinkMacSystemFont,Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b0d0e">
    <tr><td align="center" style="padding:40px 16px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px">
        <tr><td style="padding:0 0 16px;color:#f1f3f5;font-size:14px;font-weight:600">
          <span style="display:inline-block;width:9px;height:9px;margin-right:8px;background:#31d9db;border-radius:2px"></span>next-observer
        </td></tr>
        <tr><td style="padding:28px;background:#111416;border:1px solid #25292c;border-radius:16px">
          <h1 style="margin:0 0 12px;color:#f1f3f5;font-size:24px;line-height:1.25">Activate your free copy</h1>
          <p style="margin:0 0 22px;color:#b1b8bf;font-size:15px;line-height:1.55">
            Paste this key into the Activation screen of your Observer installation, then select Activate.
          </p>
          <a href="${link}" rel="noreferrer" style="display:inline-block;padding:11px 16px;margin-bottom:20px;background:#31d9db;color:#081416;text-decoration:none;border-radius:8px;font-size:14px;font-weight:700">Copy activation key</a>
          <p style="margin:0 0 9px;color:#b1b8bf;font-size:13px;line-height:1.4">
            The button opens a browser page. You can also select the key below.
          </p>
          <pre style="margin:0;padding:13px;background:#0b0d0e;border:1px solid #303638;border-radius:8px;color:#f1f3f5;font:12px/1.6 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-all;overflow-wrap:anywhere">${displayKey}</pre>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  };
}
