# Power BI semantic models

Facts here were read from Microsoft Learn on 2026-12-29 and are listed in `sources.md`.
Anything marked UNVERIFIED was written from general knowledge.
Limits, modes and features change often: check current documentation before relying on a figure.

## Shape

- Model a star: fact tables that summarise and dimension tables that filter and group.
  Learn's star schema guidance says a relationship's cardinality and not a table property decides whether a table acts as a dimension or a fact: the "one" side is the dimension and the "many" side is the fact.
- A fact table loads rows at one consistent grain.
  Declare it in the table description and test it upstream.
- A relationship needs a single unique column on the "one" side.
  A type 2 dimension repeats the natural key: relate on the surrogate key.
- Keep dimension tables unmixed with facts.
  A table that is both makes relationship direction ambiguous.
- Hide keys and bridge tables from the report view and expose measures.

## Relationships

- Prefer one-to-many with a single filter direction, from dimension to fact.
  This is also how security filters propagate by default.
- A many-to-many relationship in Power BI Desktop is modelled with a bridging table that holds the valid key pairs.
  Learn's example relates two dimensions to the bridge with one-to-many relationships.
  The bridge-to-dimension relationship has to let the filter reach the fact table.
  A single-direction relationship from the bridge to the fact filters the fact by the bridge rows.
  A category slicer on the other dimension reaches the bridge only with a bidirectional bridge-to-dimension relationship (scoped to the bridge and tested for ambiguous paths) or with `CROSSFILTER` or `TREATAS` inside the measures that need it.
  Filtering works then.
  It does not make summing a fact measure through it correct: a line that belongs to two categories is counted in each.
  The grand total with no category filter stays correct and only the category rows overflow, so the check is that the breakdown sums to the total.
  Allocate in the data or avoid summing through the bridge (see `grain-and-dimensional-models.md`).
- Bidirectional filtering can create ambiguous paths and slow queries.
  Use it only for a stated need and test the totals after enabling it.
- Role-playing dates: one active relationship and inactive ones activated inside measures or separate date tables.
  UNVERIFIED in detail: check the DAX function documentation for the exact function names for your use.

## Measures

- Define business logic as measures, not as visuals with implicit aggregations.
  Implicit measures differ between reports.
- A measure is evaluated in filter context.
  Understand the context before debugging a number.
- Write ratios with a divide that handles a zero denominator, as the DAX reference documents.
- Keep one definition per measure and put the owner in the description.
- The DAX sketches in the worked trace are not run by this plugin.
  Treat them as sketches and test them in a copy of the model.

## Storage modes and refresh

| Mode | Data lives | Refresh | Notes |
| --- | --- | --- | --- |
| Import | In the model | Copies data; time grows with volume | Fast queries; the model is a snapshot |
| DirectQuery | At the source | None; each query goes to the source | Source load and latency matter |
| Direct Lake (Fabric) | Delta tables in OneLake, loaded to memory on demand | A refresh reframes metadata and references the latest files and is cheap | Preparation moves to the lakehouse or warehouse; fallback behaviour depends on the variant |

Incremental refresh for import tables:

- Create two Power Query parameters named `RangeStart` and `RangeEnd`, date and time type, case-sensitive.
  The service replaces them per partition.
- Filter the fact on a date column with those parameters, with the filter folding to the source where the source supports it.
  Verify folding, because a step that breaks it makes each partition read everything.
- The policy keeps recent partitions refreshed and older ones historical.
  A late event whose date falls in a historical partition is not picked up unless the refresh period covers it.
  Set the refresh window to the allowed lateness of the pipeline.
- A real-time DirectQuery partition is a Premium feature; check current documentation for the capacity requirement.
- Refresh operations have time limits that depend on capacity.
  Learn names two-hour and five-hour limits for the non-XMLA path; check the current page for the figure that applies.
- Republishing a model from Desktop after the first publish removes existing partitions and data in the service.
  Use metadata-only deployment tools for changes after that.

Direct Lake:

- Refresh is framing, not copying.
  A pipeline that finishes writing Delta tables is followed by a reframe so the model reads the new files, either automatically or by a programmatic refresh.
  Check the variant's settings in the Direct Lake overview.
- Direct Lake on SQL endpoints can fall back to DirectQuery in listed cases, for example when a view is the source or when the warehouse uses SQL-based granular access control.
  Direct Lake on OneLake does not fall back that way.
  Know which variant is in use before predicting performance or security behaviour.

## Row-level security

From the Learn RLS article:

- A role holds DAX filter expressions on tables.
  Users are assigned to roles in the service, not in Desktop.
- RLS restricts only users with the Viewer role in the workspace.
  It does not apply to Admin, Member or Contributor, who can edit the model.
  Anyone who must be restricted can be given only the Viewer role.
  Viewers with Build permission are still restricted when they use Analyze in Excel.
- Filters on a dimension propagate to the fact through relationships in the one-to-many direction.
  By default security filtering is single direction even where the relationship is set bidirectional.
  An option applies the security filter in both directions and is meant for dynamic security; Learn warns of a performance cost and limits it to one relationship per table taking part in several bidirectional ones.
- Dynamic RLS uses `USERPRINCIPALNAME()` or `USERNAME()` with a user-mapping table in the model.
  The value in the mapping table must match the format the function returns.
  For guest users in a B2B setup the returned value may differ from the email; verify with a test measure.
- Use Test as role to check a role, noting its limits: it uses your identity and does not reveal guest identity problems.
- Direct Lake: semantic model RLS is supported and Learn strongly recommends a fixed identity connection for it.
  SQL analytics endpoint RLS on a Direct Lake on SQL model makes queries fall back to DirectQuery.
  For an Import model that also has source-side security, the permissions must be duplicated in the model.
- Object-level and column-level security are separate features with their own rules; check current documentation.

Design rules that follow:

1. Put the filter on a dimension, never on the fact.
   One role edit then covers every fact that relates to it.
2. Decide whether access follows the attribute at the time of the event or the current attribute for a type 2 dimension.
   The two give different numbers for a person who moved.
3. Default deny: a user in no role mapping sees nothing.
   Check what your tenant does with a user not in any role and test it with a real viewer account.
4. Test the boundary with measures that cross relationships: a total, a by-category breakdown and a distinct count.
   The local fixture does this with a region role (`rls.mjs` and its tests).
5. Reconcile the scoped report to the scoped source and not to the global total.
