# Landing zone design

Facts are as documented on 2026-12-28.
[governance.md](governance.md), [networking-private-connectivity.md](networking-private-connectivity.md) and the other sidecars check an existing landing zone.
Use this file when the task is to design one or to explain the decisions behind the structure.
It never provisions anything.

## Inputs to collect

- The number of workload teams now and in two years and how they ask for a new environment.
- Regulatory or contractual boundaries as given (data residency, separation of duties) and who interprets them.
- Existing identity provider, on-premises networks and address ranges that must not overlap.
- The operations model: central platform team, federated teams or a mix.
- The team's skill with Bicep, Terraform or both and the pipeline system.
- Budget and cost reporting needs.

Mark any missing item UNSET and ask the person.
Do not invent counts, ranges or compliance conclusions.

## Design areas

The Cloud Adoption Framework lists eight design areas: Azure billing and Microsoft Entra tenant, identity and access management, resource organisation, network topology and connectivity, security, management, governance and platform automation and DevOps.
Work through them in that order and skip an area only when it is already settled.

1. Azure billing and Microsoft Entra tenant: the enrolment and billing setup and the tenant the platform lives in.
   One tenant unless there is a stated reason for more ([../azure-identity/tenant-and-access-topology.md](../azure-identity/tenant-and-access-topology.md)).
2. Identity and access management: groups map to roles and privileged access is time-bound.
3. Resource organisation: management group hierarchy and subscriptions.
   - Separate platform subscriptions (identity, connectivity, management) from workload subscriptions.
   - Group workloads by the policy they need: for example one group for workloads that are reachable from the internet and one for workloads that are internal only.
   - Add a sandbox group with strong guardrails and no route to production.
   - Keep the hierarchy shallow; every level is a policy inheritance decision.
   - Subscription vending: a self-service request that creates a subscription with baseline policy, network peering, budgets and role assignments through code.
     Without it, teams ask by email and the hierarchy decays.
4. Network topology and connectivity: choose hub-spoke or a managed wide-area hub (Virtual WAN) with the table below.
5. Security: central logging, Defender plans chosen per resource type with the cost known, private connectivity for data services where the data classification requires it.
6. Management: one place for platform logs, alerting owners, patch and update policy, backup policy.
7. Governance: policy initiatives, tag policy, allowed regions, cost budgets ([policy-rollout-and-diagnosis.md](policy-rollout-and-diagnosis.md)).
8. Platform automation and DevOps: the whole platform in code, deployed by a pipeline with a plan or what-if step and approval, with the platform repository separate from workload repositories.

## Hub-spoke or Virtual WAN

| Signal | Lean toward hub-spoke built by the team | Lean toward Virtual WAN |
|---|---|---|
| Branches and sites | Few | Many sites or many regions to interconnect |
| Routing control | Needs custom routing and network virtual appliances placed by the team | Accepts Microsoft-managed routing for standard patterns |
| Team skill | Networking skill in the platform team | Small platform team that prefers managed routing |
| Cost model | Pay per component, predictable for a small estate | Pay for the hub and units, check the current price list |
| Migration | Existing hub-spoke in place | Greenfield or a planned network redesign |

Check the current Cloud Adoption Framework pages for the supported topologies and their limits before recommending one.
Whichever you choose, give the address plan, the DNS design (private DNS zones linked to the right networks, a central resolver) and the egress path (firewall or none) in the design.

## Platform and application landing zones

The platform landing zone holds shared services.
Application landing zones hold workloads and inherit policy.
A workload that needs an exception to inherited policy goes through the exemption process with an owner and an expiry, not through a one-off subscription outside the hierarchy.

## Design decisions to record

Subscription model, hierarchy depth, network topology, DNS pattern, egress control, policy effect posture (audit first, then enforce) and the team that owns each platform component.
Each is a decision with a reversal condition (`/pro-ai-sdlc:adr` when installed).

## Failure modes

- A hierarchy that mirrors the org chart and not the policy needs.
- Address ranges that overlap with on-premises ranges, found after peering.
- A hub that every team can change.
- Private endpoints with no DNS plan.
- A platform team of one with a design that assumes ten.
- An enforcing policy set released without an audit period.

## Output

A diagram or table of the hierarchy and networks, the decisions with reasons and reversal conditions, the open questions, the rollout order (platform first, then a pilot workload, then vending) and the checks for the review skill to run once code exists.
The pinned `azure-enterprise-infra-planner` upstream skill can generate infrastructure code against a real subscription after a plan is approved; it reads and can change a tenant so the gate in `azure-skills-bridge` applies.
