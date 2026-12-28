set -e
mkdir -p docs
cat > docs/vendor-sdk.md <<'T'
# Tillgate reader SDK integration notes (vendor, v6.2)

- Ships as a prebuilt Android AAR and an iOS XCFramework. No npm package.
- Android: add their Maven repository and edit `MainApplication` to register `TillgateRuntime.attach(this)` before React Native starts.
- iOS: add a pod from a private spec repo, edit `AppDelegate` to call `[TillgateRuntime start]` first and add a Bluetooth background mode and a custom entitlements file.
- The vendor provides a React Native wrapper as source code in a zip. It is written for the old bridge and the vendor says a New Architecture wrapper is "planned".
- Support is only offered for the project layouts in their sample app, which is a bare React Native project.
- Our team: three JavaScript developers, no native developers on staff. We want to ship JavaScript fixes to tablets within a day.
T
cat > package.json <<'T'
{ "name": "fenwick-pay", "version": "0.0.1", "private": true }
T
