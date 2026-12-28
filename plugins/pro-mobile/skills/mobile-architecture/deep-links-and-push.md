# Deep links and push

## Link types

| Type | Platform | Verified | Notes |
| --- | --- | --- | --- |
| Custom scheme (`myapp://`) | Both | No | Any app can register the same scheme |
| Universal link | iOS | Yes, by `apple-app-site-association` on your domain | Falls back to the web page |
| App link | Android | Yes, by `assetlinks.json` on your domain | Needs `autoVerify` and a matching certificate fingerprint |

Prefer verified https links for anything that matters.
Use a custom scheme only for cases where nothing sensitive can happen.

## Verification setup

- The association file is served over https at the well-known path with no redirect and a JSON content type.
- It lists the right app id and, on Android, the signing certificate fingerprints for every build that ships (release, Play App Signing and any internal track).
- The manifest or entitlement lists the exact hosts.
- Test on a real device with a fresh install because the system caches verification results.

## Treat the link as untrusted input

A link is a request from anyone who can make the user tap it.
The handler must:

- Parse with a real URL parser and match against an allow-list of routes.
- Validate and bound every parameter (ids, enums, lengths) and reject the rest.
- Never pass a parameter into a web view URL, a file path or a SQL string unchecked.
- Never put a token, a password or a one-time code in a link that the system logs or another app can read.
- Never perform a state-changing action on open.
  Land on a screen that asks the user to confirm.

## No authentication bypass

A link handler must not skip the sign-in gate.
The usual pattern: store the pending destination, run the auth flow, then navigate.
Authorise the object, not only the user: opening `/orders/42` must check that order 42 belongs to the signed-in account on the server.
Test with a signed-out cold start and with another account's id.
In a navigation library that builds the stack from the URL, make sure protected routes are guarded in the router and not only hidden from the tab bar.

## Deferred deep links

A link tapped before install needs the install attribution service or a clipboard-free flow.
Treat the carried destination as untrusted too.
Do not read the clipboard without a visible reason because current OS versions show a notice.

## Push notifications

- Tokens: request permission at a moment the user understands.
  Send the token to the server with the user and device id.
  Handle token refresh and remove tokens on sign-out.
  An invalid-token response from the provider means delete the token.
- Payload privacy: the notification passes through the platform provider and shows on a lock screen.
  Keep sensitive content out of the payload.
  Send an id and fetch the content after unlock, or use the platform's notification service extension to decrypt locally.
- A push tap is a deep link.
  Apply every rule above to the payload route.
- Silent or background pushes are best effort.
  The system throttles them and may drop them, the user can disable background refresh and a force-quit app on iOS may not receive them.
  Never design a feature that needs a silent push to be correct.
  Use it as a hint to sync and keep a pull path.
- Respect channels (Android) and categories (iOS) so users can mute one kind without losing all.
- Limits, quotas and payload sizes change: check current provider documentation.

## Tests worth writing

- A link with a malformed or oversized parameter does nothing harmful.
- A link opened while signed out lands on sign-in and then on the target.
- A link to another account's object shows a not-found or forbidden state.
- A push payload with an unknown route is ignored.
