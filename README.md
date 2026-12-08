# Central Institute of Management

Courses, proctored test series, question practice and classroom records, for students, teachers and admins.
Everything runs on one free Cloudflare Worker.

## Folders

```
packages/
  cim-student-portal/   public website, student area and the Get the app page
  cim-admin-portal/     /admin, /faculty and /developer
  cim-api/              the server: Cloudflare Worker, D1 database, files
  cim-cloud/            how both websites talk to the server
  cim-atoms/            shared screens and components
android-native/              the Android app for students (Kotlin)
scripts/                     build the combined site, make notification keys
docs/                        feature list, putting it online, Android, backups
```

## Run it on your computer

No Cloudflare account is needed.

```powershell
npm install --legacy-peer-deps
```

First time only (loads the question backup from `backups/`, then demo courses and one account per role):

```powershell
npm run db:setup
```

```powershell
npm run db:seed
```

Then start it and open http://localhost:8787:

```powershell
npm run site:local
```

Test accounts for this computer are listed in `packages/cim-api/scripts/seed-local.mjs`.

| Address | Who |
|---|---|
| `/` | Public website |
| `/student` | Students |
| `/faculty` | Teachers |
| `/admin` | Admins |
| `/developer` | System status, plus everything an admin can do |

While changing screens, run `npm run dev:api` in one window and `npm run dev:student` or
`npm run dev:admin` in another.

## Checks

```powershell
npm test
```

```powershell
npm run lint
```

## Guides

- [Features](docs/FEATURE-LIST.md)
- [Put it online](docs/CLOUDFLARE.md)
- [Android app](docs/ANDROID.md)
- [Backups](docs/QUESTION-BACKUP.md)
