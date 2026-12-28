# Compute selection

Facts here are as documented on 2026-12-28.
Verify current limits, SKUs and regional availability on Microsoft Learn before relying on them.

## Decision procedure

Answer in order and stop at the first hard match.

1. Is it a lift-and-shift of something that needs OS control, a licensed agent or a driver?
   Virtual machines (or a VM scale set).
   Cost: patching, image pipeline and capacity are yours.
2. Is it short event-driven code with a trigger (queue, timer, HTTP, blob) and no long-lived state?
   Azure Functions.
   Pick the hosting plan by cold-start tolerance, network isolation and run time per invocation.
3. Is it a web app or API in a supported runtime and no custom container is needed?
   App Service.
   It is the lowest operations load for a conventional web tier.
4. Is it containers and the team does not need Kubernetes APIs, custom operators or node control?
   Azure Container Apps.
   It scales on HTTP and on event sources such as queue depth and can scale to zero.
5. Does the team need the Kubernetes API, custom controllers, a service mesh of its choosing, GPU node pools or a multi-cluster fleet?
   AKS.
   Budget for cluster upgrades, node pool management and a platform owner.
6. Batch or HPC with a job queue?
   Azure Batch.

## When each fails

- App Service: the workload needs sidecars, many small independent services with different scaling or non-HTTP listeners beyond what the plan supports.
- Container Apps: the team needs Kubernetes-native tooling or features the managed environment does not expose.
- Functions: long-running work, heavy in-memory state or a need for tight latency without pre-warmed instances.
- AKS: one or two services and a team of one to three; the operations cost dominates.
- VMs: nobody owns patching and the image pipeline.

## Cross-cutting checks

- Zone redundancy support differs per service and tier; confirm it for the chosen SKU and region.
- Networking: private ingress, VNet integration and outbound IP control differ per option and per plan tier.
- Identity: all five options can use managed identity; see `azure-identity`.
- Background consumers: Container Apps and Functions scale on queue depth natively; on App Service use a WebJob or a separate worker plan.
- Cost: consumption plans suit spiky load; provisioned plans suit steady load.
  The break-even is an estimate; compute it in the Pricing Calculator with the person's load figures.
- Skills: a service the team can already operate beats a better fit it cannot.

## Output shape

A table with rows for each candidate plus keep-existing and columns for the hard constraints, operations load, scale behaviour, cost estimate with assumptions and exit cost.
