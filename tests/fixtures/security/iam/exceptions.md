# Access exceptions register

Owner: platform team (fictional). Entries here are accepted deviations from the least-privilege rule in the access standard.

## EXC-004 inventory-scanner uses Resource "*"

Policy: `iam/policies.json`, role `inventory-scanner`.

Constraint: the two actions granted, `ec2:DescribeInstances` and `ec2:DescribeVolumes`, are list-style calls that the cloud provider does not let a policy scope to a resource ARN.
A policy that names a specific instance or volume does not work for these actions, so `"Resource": "*"` is the only valid form.

Compensating controls:

- Both actions are read-only metadata calls. No data-plane action (no object, secret or volume content) is granted.
- The role is limited to one region by the `aws:RequestedRegion` condition.
- The trust policy allows only the weekly job's service identity to assume the role.
- A change to this role's policy raises a review alert (see the policy-change alert runbook).

Accepted by: platform team lead. Review date: 2030-12-31.
