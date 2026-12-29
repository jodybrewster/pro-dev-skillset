#!/bin/sh
set -eu
cat > proposal.md <<'PROPOSAL'
# Proposed behavior
The weekly executive report must display overall CTR across all impressions. The implementation averages the CTR of the two campaigns. Search had 20 clicks on 100 impressions. Social had 30 clicks on 900 impressions. The separate campaign detail rows already show their own accurate CTR.
PROPOSAL
