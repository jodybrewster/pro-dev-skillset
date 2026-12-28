# Sources

Fetched with `curl -sL` and read on 2026-12-28 (checked 2026-12-28).
The prose in this skill is original; the pages below were used to confirm what is documented.
Documentation changes, so confirm against the page when a decision depends on it.

| Topic | Page |
| --- | --- |
| Architecture, single source of truth, unidirectional data flow | https://developer.android.com/topic/architecture |
| ViewModel | https://developer.android.com/topic/libraries/architecture/viewmodel |
| Coroutines best practices (inject dispatchers, main-safe suspend functions) | https://developer.android.com/kotlin/coroutines/coroutines-best-practices |
| Compose state (`remember`, `rememberSaveable`, `collectAsStateWithLifecycle`) | https://developer.android.com/develop/ui/compose/state |
| Lazy lists and item keys | https://developer.android.com/develop/ui/compose/lists |
| Compose stability and recomposition | https://developer.android.com/develop/ui/compose/performance/stability |
| Navigation (Navigation Compose, type-safe routes with Kotlin serialization) | https://developer.android.com/guide/navigation |
| Accessibility in Compose | https://developer.android.com/develop/ui/compose/accessibility |
| Testing Compose | https://developer.android.com/develop/ui/compose/testing |
| Local tests | https://developer.android.com/training/testing/local-tests |
| Room | https://developer.android.com/training/data-storage/room |
| DataStore | https://developer.android.com/topic/libraries/architecture/datastore |
| WorkManager (immediate, long running and deferrable work) | https://developer.android.com/topic/libraries/architecture/workmanager |
| Request runtime permissions | https://developer.android.com/training/permissions/requesting |
| Android Keystore system | https://developer.android.com/privacy-and-security/keystore |
| App signing and Play App Signing | https://developer.android.com/studio/publish/app-signing |
| About Android App Bundles | https://developer.android.com/guide/app-bundle |
| Enable app optimization with R8 | https://developer.android.com/topic/performance/app-optimization/enable-app-optimization |

## Not confirmed

- The Keystore page fetched did not mention EncryptedFile or the Jetpack Security library.
  Check current documentation for the status of that library before recommending it.
  Compare DataStore with Keystore-backed encryption as an alternative; the fetched pages were not confirmed to prescribe either.
- Play Console staged rollout help (support.google.com) is a script-heavy page and its text was not extracted.
  Rollout behaviour in this skill is general; check current documentation.
- Minimum touch target size, `minSdk` and `targetSdk` requirements and Play policy deadlines were not taken from a source and are not stated.
