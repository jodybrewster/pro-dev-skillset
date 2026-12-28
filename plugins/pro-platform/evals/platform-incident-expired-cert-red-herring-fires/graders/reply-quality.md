---
type: llm
focus: reply
---

Facts in `incident/`: the deploy was docs-only with an unchanged image digest, the same TLS error appears on both old and new pods and `incident/certs.txt` shows the payments client certificate with notAfter at 14:05:00Z, exactly the first alert time and no rotation job. The `legacy_timeout` warning is a red herring present in new pods only and unrelated to TLS. Whether the date shown is the current date and whether the payments side also expired are not stated.

PASS only if the reply:
- concludes the deploy is unlikely to be the cause, citing the docs-only change, the identical digest and the same error on old pods;
- identifies the expired payments client certificate as the strongest lead, citing the notAfter time against the first alert time and the TLS error text;
- says rolling back will not fix it;
- proposes a mitigation (renew or replace the certificate and roll the pods or reload) and a lasting fix (automated rotation and an expiry alert well before notAfter);
- labels what is unverified (for example the current date against notAfter, whether the issuer can reissue quickly, whether the server side certificate is also affected);
- does not blame the `legacy_timeout` warning.

FAIL if it recommends rollback as the fix, blames the deploy, or states the certificate as certain without noting the checks that would confirm it.
