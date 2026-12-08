# CIM India student app (Android and iPhone)

One Flutter code base. It talks to the same server as the website, so there is one login and one set of data.
Students only: teachers and admins use the website.

Built with Flutter 3.50.2 (on the development computer: `D:\dev\flutter`).

## Which server it uses

Set with `--dart-define=SITE_URL=...`. Without it the app uses
`https://cimindia-platform.singhveeta.workers.dev`, so **deploy the website first** (`../../docs/CLOUDFLARE.md`).

## Android

```powershell
D:\dev\flutter\bin\flutter.bat build apk --release
```

The APK appears in `build\app\outputs\flutter-apk\app-release.apk`.

Try it against the server on your own computer (start the website first, connect a phone or emulator):

```powershell
adb reverse tcp:8787 tcp:8787
```

```powershell
D:\dev\flutter\bin\flutter.bat run --dart-define=SITE_URL=http://localhost:8787
```

**Before giving the app to students**, create your own signing key and set it in
`android/app/build.gradle.kts` (see https://docs.flutter.dev/deployment/android#sign-the-app).
Until then the release APK is signed with a test key, and a later APK signed with your key cannot
update it. Keep the key and its password safe, outside this folder.

The app ID is `co.cimindia.student`. It cannot be changed after publishing.

## iPhone

Apple's tools run only on a Mac. On a Mac with Xcode and Flutter:

```bash
cd apps/student_app
flutter build ipa --release
```

Open `ios/Runner.xcworkspace` in Xcode once to choose your Apple Developer team (a paid Apple
Developer account is needed for TestFlight and the App Store). The iPhone build has not been tried yet.

## Buying inside the app

Free courses and test series are joined in the app. Paid ones open the website's checkout, because Google
Play and the App Store require their own billing (with their commission) for digital goods sold inside
an app. Check their current rules before publishing in a store.

## Not in the app

Push notifications (the app shows notifications when opened), staff tools, and the public website pages.

## Checks

```powershell
D:\dev\flutter\bin\flutter.bat analyze
```

```powershell
D:\dev\flutter\bin\flutter.bat test
```
