# Form, Table and Virtual

Part of [tanstack-start](SKILL.md).
Facts as documented on 2026-12-28; see [sources.md](sources.md).
Install the library first.
Form and Virtual ship no Intent skills, so this note is the reference.
Table and DB do ship Intent skills; load them with [tanstack-intent-bridge](../tanstack-intent-bridge/SKILL.md) for the installed version.

## TanStack Form

Use it when a form has cross-field rules, async checks, arrays of fields or fine-grained re-rendering.
A two-field login form does not need it.

Validation:

- Choose when each rule runs: `onChange`, `onBlur`, `onSubmit` and their async forms (`onChangeAsync`, `onSubmitAsync`).
  Cheap shape rules on change or blur, expensive or server rules on submit.
- Validators can live on a field or on the form.
  A form-level `onSubmitAsync` can return errors keyed by field, which fits one API call that validates everything.
- Debounce async validators with `asyncDebounceMs`.
- Standard Schema libraries (Zod, Valibot, ArkType, Effect Schema) can be passed directly.
  A schema whose validator returns a promise (Yup does) must go in an async validator.
- Any truthy value is an error.
  Strings are the usual choice; objects are allowed for richer messages.

Server errors:

- Client validation is a convenience.
  The server function validates again with the same schema and returns field errors.
- With Start, `@tanstack/react-form-start` provides `createServerValidate` and `ServerValidateError`, which let a server function validate submitted `FormData` and send errors back so the form works with and without JavaScript.
  Check the Form SSR guide for the current API before writing it.
- Map a server failure to a field with the form-level async validator or by setting field meta.
  Show a generic message for errors the person cannot fix.
- Never put the user id, tenant id or price in a hidden field and trust it: the server derives them ([server-functions-and-auth.md](server-functions-and-auth.md)).
- Disable the submit button with `isSubmitting` to prevent double posts and still make the endpoint safe to repeat.

Accessibility: connect each error to its input with `aria-describedby`, render errors with `role="alert"` and keep labels tied to inputs.

## TanStack Table

Headless: it manages state and row models and renders nothing.

- Start with client-side processing.
  Pass the whole dataset and enable the row models you need.
  Tables of a few thousand rows are usually fine in a browser; measure the payload size, memory and interaction time before deciding otherwise.
- Move to server-side processing when the full dataset is slow or costly to fetch, the browser sees only a page, permissions are enforced by the backend or data changes often.
- Choose one side per pipeline.
  With server pagination the server must also sort and filter, because client sorting or filtering sorts only the loaded page.
  Facet counts from one page describe that page only.
- Set `manualPagination`, `manualSorting` and `manualFiltering` and provide `rowCount` or `pageCount`.
- Keep table state (page, sort, filters) in route search params and in the query key, so reload and back work and the server sees it: [routing-and-loaders.md](routing-and-loaders.md).
- Memoise `data` and `columns`; a new array every render makes the table recompute.
- Every server call behind a table authorises and validates page size, sort column and filter values against an allowlist.
- Table is at version 9 as of 2026-12-28 and v8 code differs; check the installed version before copying examples and read the migration skill the package ships.

## TanStack Virtual

Use it when a list or grid has thousands of nodes and rendering them all is the measured problem.
A list of 200 simple rows does not need it.

- `useVirtualizer({ count, getScrollElement, estimateSize, overscan })` returns the visible items.
  The scroll container needs a fixed height and `overflow: auto`.
- Fixed-size rows: return the size from `estimateSize`.
  Variable rows: give a good estimate, set `data-index` and pass each element to `measureElement`.
- Changing `estimateSize` does not remeasure existing items; call `measure()` after a width change.
- Raise `overscan` a little if fast scrolling shows blank rows and lower it if rendering is the cost.
- Virtualisation removes off-screen rows from the DOM: in-page search, anchor links and screen readers cannot see them.
  Keep a text alternative or a pagination fallback where that matters and keep row focus handling explicit.
- Combine with Table by virtualising `table.getRowModel().rows`.
- For infinite lists load the next page when the last virtual item is near the end, using a Query infinite query ([../tanstack-query/query-keys-and-cache.md](../tanstack-query/query-keys-and-cache.md)).

## Checks

- Submit a form with JavaScript disabled or by calling the function directly: the server rejects invalid input.
- Table: sort on page 3 gives the same order as sorting the whole set on the server.
- Virtual: scroll a 100000-row list at the target device class and confirm the frame cost in the profiler instead of guessing.
