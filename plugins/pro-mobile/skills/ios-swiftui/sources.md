# Sources

Fetched with `curl -sL` on 2026-12-28 (checked 2026-12-28).
The prose in this skill is original.
Apple documentation pages need JavaScript in a browser, so the documentation JSON endpoint was used: `https://developer.apple.com/tutorials/data/documentation/<path>.json`.
Each row below returned content; confirm against the page when a decision depends on it.

| Topic | Page |
| --- | --- |
| SwiftUI overview | https://developer.apple.com/documentation/swiftui |
| Managing model data in your app | https://developer.apple.com/documentation/swiftui/managing-model-data-in-your-app |
| State (notes the Xcode 27 macro change as documented) | https://developer.apple.com/documentation/swiftui/state |
| Bindable | https://developer.apple.com/documentation/swiftui/bindable |
| Environment | https://developer.apple.com/documentation/swiftui/environment |
| Dynamic type size | https://developer.apple.com/documentation/swiftui/dynamictypesize |
| NavigationStack | https://developer.apple.com/documentation/swiftui/navigationstack |
| Observation | https://developer.apple.com/documentation/observation |
| Swift concurrency | https://developer.apple.com/documentation/swift/concurrency |
| Task | https://developer.apple.com/documentation/swift/task |
| MainActor | https://developer.apple.com/documentation/swift/mainactor |
| Actor and Sendable | https://developer.apple.com/documentation/swift/actor and https://developer.apple.com/documentation/swift/sendable |
| SwiftData | https://developer.apple.com/documentation/swiftdata |
| Keychain services | https://developer.apple.com/documentation/security/keychain-services |
| Background Tasks | https://developer.apple.com/documentation/backgroundtasks |
| Accessibility | https://developer.apple.com/documentation/accessibility |
| XCTest | https://developer.apple.com/documentation/xctest |
| Swift Testing | https://developer.apple.com/documentation/testing |
| Previews in Xcode | https://developer.apple.com/documentation/swiftui/previews-in-xcode |
| Distributing your app for beta testing and releases | https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases |
| Privacy manifest files | https://developer.apple.com/documentation/bundleresources/privacy-manifest-files |
| Describing use of required reason API | https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api |

## Could not fetch or confirm

- The App Store Review Guidelines, the TestFlight page and the App Store Connect upload-builds help page returned HTML that needs JavaScript; their text was not extracted.
  Review rules, beta review requirements and phased release behaviour are therefore not stated as facts here; check current documentation.
- The Apple pages do not state minimum OS versions in the text extracted, so no availability claim is made for SwiftData, Observation or Swift Testing.
- The list of required reason API categories and their approved reasons was not copied; read the page for each release.
