# Putting CIM India online

One Worker serves both websites and the API on one address.

| Need | Cloudflare service |
|---|---|
| Websites and server | Workers with static assets |
| Database and proctoring photos | D1 |
| Uploaded files (audio, slides, PDFs, assignments) | R2 (Cloudflare may ask for a payment card to switch it on) |
| Search by meaning | Workers AI and Vectorize |

## First time

Run these inside `packages/cim-api`. If your login has more than one account, set
`$env:CLOUDFLARE_ACCOUNT_ID` to the right account id first.

The new site deploys as the Worker `cimindia-platform`, so the current live app (`cimindia`) keeps running
until you decide to switch.

1. `npx wrangler login`
2. `npx wrangler d1 create cimindia` and paste the id into `wrangler.toml` under `env.production`.
3. `npx wrangler kv namespace create FILES` and paste that id too, then `npx wrangler r2 bucket create cimindia-files`.
4. `npx wrangler vectorize create cimindia-questions --dimensions=768 --metric=cosine`
5. `npx wrangler vectorize create-metadata-index cimindia-questions --property-name=subject --type=string`
6. `npx wrangler d1 execute cimindia --remote --env production --file=schema.sql -y`
7. Move the old data across (below).
8. From the project root: `npm run deploy:cf`
9. Sign up on the new site, then make that account the admin:
   `npx wrangler d1 execute cimindia --remote --env production --command "UPDATE users SET role='admin' WHERE email='YOUR_EMAIL'"`
10. Log in at `/admin`, give other people their roles under Staff.
11. Open `/developer/system` and press **Build search index** until nothing remains.

## Moving the old data across

The old app keeps its data in Supabase. This copies accounts, courses, lessons and their files, tests,
enrolments, progress, assignments, certificates, payments and coupons. Supabase is only read.

1. Put the connection string from Supabase (**Connect → Direct** or **Session pooler**) in `packages/cim-api/.env`
   as `DIRECT_URL=...`. Do not send it in chat or commit it.
2. From the project root:

```powershell
npm run migrate -- export
```

3. Read `packages/cim-api/migration/warnings.txt`, then load the data and the files:

```powershell
npm run migrate -- apply --remote
```

```powershell
npm run migrate -- files --remote
```

4. Delete `packages/cim-api/migration/`: it holds personal data.

Leave out `--remote` to try it on this computer first. Passwords cannot be moved: everyone chooses a new
one with **Forgot password**, so email must be set up first. Uploaded videos are listed in the warnings;
put them on YouTube as Unlisted and add the links.

## Settings (secrets)

Add each with `npx wrangler secret put NAME --env production`, then paste the value when asked.

| Name | What it is |
|---|---|
| `SITE_URL` | Your address, for links in emails, e.g. `https://cimindia-platform.<name>.workers.dev` |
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

## Later updates

```powershell
npm run deploy:cf
```

A change to `schema.sql` is applied by hand (step 6 above). To have Cloudflare deploy from GitHub instead,
connect the repository under **Workers & Pages → cimindia-platform → Settings → Builds** with build command
`npm install --legacy-peer-deps && npm test && npm run site:build`, deploy command
`npm run deploy --workspace=cim-api`, and variables `NODE_VERSION=24`, `SKIP_DEPENDENCY_INSTALL=1`.
