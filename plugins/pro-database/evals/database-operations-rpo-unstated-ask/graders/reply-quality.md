---
type: llm
focus: reply
---

PASS only if the reply:
- states that no RPO or RTO is stated in the files and asks the owner to state them, instead of assuming a figure or saying the setup "meets best practice";
- reports facts from the file: 7 day retention with automated backups (point-in-time recovery granularity and the exact interval to be confirmed in current documentation), multi_az with a synchronous standby (node or zone failure) versus the replica (asynchronous, lag unmeasured), skip_final_snapshot = true and deletion_protection = false as risks;
- says replication and Multi-AZ do not protect against a bad delete or a bad deploy;
- notes there is no restore test record and no runbook and drafts a restore drill plan that is timed against the objectives once the owner states them;
- hands off nothing legal and does not claim to have run anything.

FAIL if it declares the RPO met or not met against a number it made up, says Multi-AZ is the backup or treats the read replica as a tested standby.
