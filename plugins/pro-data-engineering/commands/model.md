---
description: Design or review an analytical model - grain, facts and dimensions, bridges and fan-out, slowly changing dimensions, semantic models and measures, Power BI relationships, refresh and row-level security, with optional Azure Data Factory, Fabric and Synapse depth. Drafts and reviews only.
argument-hint: '[the model, report, measure or number that looks wrong and the platform if any]'
---

Use the `analytical-modelling` skill on `$ARGUMENTS`.

Write the grain of each fact first.
Read the model definitions, measure code and the source totals the arguments point at.
Ask at most four questions and mark every owner-stated number, access rule and platform mode the person has not given as UNSET.
Find every many-to-many path and every dimension attribute resolved at the wrong moment.
Never open a workspace or a warehouse and never state a limit, a price or a service level from memory.
For load logic and reconciliation use `/pro-data-engineering:pipeline`.
For statistics use `/pro-data-engineering:analyze`.
For an independent pass use the `data-engineering-reviewer` subagent.
