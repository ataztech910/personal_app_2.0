This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

For the ChatGPT contact app (MCP endpoint, setup and testing), see
[docs/chatgpt-contact.md](docs/chatgpt-contact.md).
Build the public submission ZIP with `npm run package:chatgpt`; see
[docs/chatgpt-publication.md](docs/chatgpt-publication.md) for the remaining portal steps.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Next Observer activation

Observer installations use `POST /v1/registrations` on this website to request their free activation key.
The website sends the signed key through the existing Resend integration and stores the installation ID,
recipient and issuance time in this project's Supabase database.
The email includes the key in both HTML and plain text. **Copy activation key** opens
`/observer/copy-key` on the same HTTPS origin. The browser reads the key from the URL fragment,
clears it from the address bar and offers **Copy key**. The page has no external assets
or network requests. Keep Resend click tracking off for the sending domain.
 The email recipient is the owner email
supplied by the requesting Observer instance.

Apply the Observer licenses migration in `supabase/migrations` to the website's Supabase database.
Set `OBSERVER_LICENSE_ISSUER_URL` to the production HTTPS origin with no trailing slash. This must be
the same origin configured in Observer. Use a Resend-verified `MAIL_FROM` or `OBSERVER_LICENSE_FROM`.

Create a dedicated signing key and keep it outside the repository:

```bash
umask 077
openssl genpkey -algorithm Ed25519 -out observer-license-private.pem
openssl pkey -in observer-license-private.pem -pubout -out observer-license-public.pem
```

Set `OBSERVER_LICENSE_SIGNING_KEY_B64` in the website's server-side Vercel environment to the base64
encoding of the private PEM. Install only the public PEM on the Observer instance and configure
its `OBSERVE_REGISTRATION_URL` and `OBSERVE_REGISTRATION_PUBLIC_KEY_FILE`. Keep the same signing key
and origin across deploys so existing activations continue to verify.
