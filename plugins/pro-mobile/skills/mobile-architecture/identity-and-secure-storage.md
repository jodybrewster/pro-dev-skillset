# Identity and secure storage

## Sign-in flow

Use the system browser for OAuth 2.0 authorization code flow with PKCE.
iOS offers `ASWebAuthenticationSession`.
Android offers Custom Tabs through AppAuth or a vetted library.
Do not embed a web view for sign-in because the app can then read the password and the user cannot see the real address.
Do not ship a client secret in a mobile app.
A mobile app is a public client and PKCE replaces the secret.

Checklist:

- The `state` value is random per request and checked on return.
- The PKCE verifier is random, kept in memory or secure storage and used once.
- The redirect URI is an https app link or universal link where the platform supports it.
  A custom scheme can be claimed by another app.
- The redirect handler validates `state` before it exchanges the code.
- The token endpoint call uses TLS and the app accepts the system trust store unless a pinning decision was made on purpose.

## Tokens

- Access tokens are short-lived and kept in memory where practical.
- Refresh tokens are long-lived and go in the Keychain on iOS and in Keystore-backed encrypted storage on Android.
- Use refresh token rotation when the server supports it and handle the reuse-detected failure by signing out.
- Refresh once under a lock.
  Several requests that get a 401 at the same moment must share one refresh call.
- On sign-out delete tokens locally and call the revocation endpoint.

## Where secrets must not go

- Plain `SharedPreferences`, `UserDefaults`, `AsyncStorage` or a SQLite file with no encryption.
- Logs, crash reports, analytics events and URLs.
- The bundle, `app.json`, `Info.plist`, `strings.xml` or an `.env` file compiled into JavaScript.
  Anything in the bundle can be extracted.
  A key that must stay secret belongs on a server.
- Backups.
  Mark secure items so they are excluded from cloud backup and device transfer where the data must not move.

## Platform storage

iOS Keychain:

- Choose an accessibility class on purpose.
  `AfterFirstUnlockThisDeviceOnly` suits a token that background work needs.
  `WhenUnlockedThisDeviceOnly` suits data the user opens interactively.
- The Keychain can survive an app reinstall.
  Decide whether a fresh install should sign the user out and clear on first launch if so.

Android Keystore:

- Keys are generated in the Keystore and never leave it.
  Encrypt a data key with it and keep the ciphertext in app storage.
- Use maintained wrappers for encrypted storage and check their current status, because some Jetpack security libraries have been deprecated (check current documentation).
- Set `allowBackup` and backup rules so the token file is not copied to the cloud.

React Native: use a library that wraps the Keychain and Keystore (for example `expo-secure-store` or `react-native-keychain`) and never AsyncStorage for tokens.

## Biometric unlock

Biometrics unlock a local key.
They do not replace the server session.
Tie the stored secret to a key that requires user authentication so a bypass of the app prompt does not release it.
Offer a passcode fallback as the platform allows.
Handle enrolment change: when a new fingerprint or face is added the key can be invalidated and the user signs in again.
Never treat a successful biometric callback alone as proof of identity to the server.

## Other secure-storage points

- Clear sensitive screens from the app switcher snapshot (secure flag on Android, a blur view on iOS).
- Clear the clipboard use for secrets and disable autofill on fields that should not be saved.
- Jailbreak and root checks raise the cost of an attack and do not stop one.
  Do not rely on them for authorisation.
- Certificate pinning is a trade-off: it blocks interception and it can lock users out after a certificate rotation.
  Pin the public key with a backup pin and a remote way to recover.
