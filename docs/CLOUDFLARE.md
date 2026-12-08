# Putting CIM India online (Cloudflare free plan)

One Worker serves both websites and the API on one address.

| Need | Cloudflare service |
|---|---|
| Websites and server | Workers with static assets |
| Database and proctoring photos | D1 |
| Uploaded files (PDFs, assignments) | Workers KV (R2 is used instead if you bind a bucket) |
| Search by meaning | Workers AI and Vectorize |

## First time

Run these inside `packages/cim-api`. If your login has more than one account, set
`$env:CLOUDFLARE_ACCOUNT_ID` to the right account id first.

1. `npx wrangler login`
2. `npx wrangler d1 create cimindia` and paste the id into `wrangler.toml` under `env.production`.
3. `npx wrangler kv namespace create FILES` and paste that id too.
4. `npx wrangler vectorize create cimindia-questions --dimensions=768 --metric=cosine`
5. `npx wrangler vectorize create-metadata-index cimindia-questions --property-name=subject --type=string`
6. `npx wrangler d1 execute cimindia --remote --env production --file=schema.sql -y`
7. `node scripts/import-backup.mjs --apply --remote`
8. From the project root: `npm run deploy:cf`
9. Sign up on the new site, then make that account the admin:
   `npx wrangler d1 execute cimindia --remote --env production --command "UPDATE users SET role='admin' WHERE email='YOUR_EMAIL'"`
10. Log in at `/admin`, give other people their roles under Staff.
11. Open `/developer/system` and press **Build search index** until nothing remains.

## Settings (secrets)

Add each with `npx wrangler secret put NAME --env production`, then paste the value when asked.

| Name | What it is |
|---|---|
| `SITE_URL` | Your address, for links in emails, e.g. `https://cimindia.<name>.workers.dev` |
| `ADMIN_EMAIL` | Receives website contact messages |
| `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY` | Email |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Online payments (start with test keys) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Browser notifications; make them with `node scripts/vapid.mjs` |
| `PHOTO_DAYS` | Optional: how long proctoring photos are kept |

Until these are set, the site works but sends no email, takes no online payment and sends no browser notification.

**EmailJS:** the template must use `{{to_email}}`, `{{subject}}`, `{{to_name}}`, `{{message}}` and `{{link}}`, and
"Allow API requests from non-browser applications" must be on.

**Razorpay webhook:** point it at `https://<your address>/api/razorpay/webhook` with the same webhook secret.

## Changing keys from the website

An admin can enter the EmailJS and Razorpay keys, the website-messages email and the site address under
**Admin → Settings → Keys and connections**, and send a test email there. A value saved on that page wins
over the Cloudflare secret of the same name. Saved values are kept in the database; secret ones are never
shown again.

## Later updates: GitHub keeps Cloudflare in step

Cloudflare Builds tests and deploys every change pushed to `main` of `gexart/cimindia`. It is set under
**Workers & Pages → cimindia → Settings → Builds**:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `npm install --legacy-peer-deps && npm test && npm run site:build` |
| Deploy command | `npm run deploy --workspace=cim-api` |
| Build variables | `NODE_VERSION` = `24`, `SKIP_DEPENDENCY_INSTALL` = `1` |

Cloudflare makes its own deploy token, so GitHub needs no Cloudflare secret. All other keys stay in
Cloudflare or on the Settings page. A change to `schema.sql` is still applied by hand (step 6 above).
To deploy from your own computer instead:

```powershell
npm run deploy:cf
```
