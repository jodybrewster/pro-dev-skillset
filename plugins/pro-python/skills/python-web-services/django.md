# Django notes

Detail for [SKILL.md](SKILL.md).
Queryset behaviour follows the Django documentation checked on 2026-12-28; see [sources.md](sources.md).

## Queries

- `select_related(...)` joins foreign-key and one-to-one relations in the same query.
- `prefetch_related(...)` runs one extra query per lookup and joins the results in Python, so it fits many-to-many and reverse relations.
- Use `Prefetch("items", queryset=Item.objects.filter(active=True))` to filter what is prefetched.
- `only()` and `defer()` cut columns; `values()` and `values_list()` skip model construction.
- `.count()` and `.exists()` instead of `len(qs)` and `bool(qs)` when the rows are not needed.
- `bulk_create` and `bulk_update` for batches; they skip `save()` and signals, so check what depends on those.
- `F()` expressions and `update()` for counters instead of read-modify-write.
- `select_for_update()` inside `transaction.atomic()` when two writers can race.

Find N+1 by counting: in a test, `assertNumQueries(n)` or `django_assert_num_queries` from pytest-django.
Serializers are the usual culprit: a nested serializer on a field that was not prefetched.

## Views and permissions

- Apply permissions at the base class or `DEFAULT_PERMISSION_CLASSES`, then list the open views.
- In Django REST framework, `get_queryset` should filter to what the user may see.
  That gives object-level access for list and detail at once.
  A `get_object` that looks up by id without that filter is a finding.
- Use `has_object_permission` for rules that need the object.
- Do not trust a user id from the request body.

## Sync and async

Django can serve async views.
The ORM is sync-first. Calling it from async code needs `sync_to_async` or the async queryset methods where they exist.
Check the Django version in use for which methods exist.
Running under ASGI with sync views works; each sync view runs in a thread.
Mixed stacks add overhead, so choose per view with a reason.

## Settings and secrets

- Split settings by environment or read them from the environment with a typed loader.
- `SECRET_KEY`, database passwords and API keys never sit in the repository.
- `DEBUG` false, `ALLOWED_HOSTS` set and the security middleware settings on in production.
- `python manage.py check --deploy` reports common deployment problems; run it in CI against production settings.

## Migrations

Django migrations live in each app and are generated from model changes.
The service that owns the table owns its migrations; a second service must not migrate it.
Run migrations as a deploy step before or beside the rollout, not at web start-up on every replica.
Review each generated file: renames appear as drop and add unless confirmed.
A data migration should be reversible or say why not. It should not import models directly from the app (use `apps.get_model`).
Locks, backfills and expand-and-contract sequencing go to `database-engineering` in pro-database.

## Testing

pytest-django with `--reuse-db` for speed.
Use factories instead of fixtures files.
A test per permission class: anonymous, wrong user, right user.
