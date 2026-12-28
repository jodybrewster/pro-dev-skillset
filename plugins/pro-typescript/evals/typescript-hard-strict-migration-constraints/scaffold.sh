set -e
mkdir -p notes packages
cat > notes/constraints.md <<'MD'
# Constraints (Heron Freight web platform)
- 40 engineers in 6 teams, releases every weekday. A feature freeze is not allowed.
- Packages: api (180 files), web (420 files), shared (60 files), billing (90 files), legacy-admin (300 files, owned by nobody since the reorg).
- CI runs tsc per package. tsc -b for the whole repo takes 7 minutes today.
- No one has measured how many production errors were null or undefined crashes. The incident log tags "TypeError" without detail.
MD
cat > notes/error-counts.txt <<'TXT'
Counts from a scratch tsconfig that extends the repo config, one flag at a time (tsc --noEmit)
flag                           errors   top directories
noImplicitAny                    210    legacy-admin 190
strictNullChecks                1,420   legacy-admin 900, web 360, billing 110
strictPropertyInitialization      95    legacy-admin 80
useUnknownInCatchVariables        60    api 40
noUncheckedIndexedAccess        2,310   web 1,100, api 700, legacy-admin 400
exactOptionalPropertyTypes        340   shared 210
all of the above together       about 3,900 (overlaps)
Counts exclude files under generated/ (excluded in tsconfig include) and 14 files with // @ts-nocheck.
TXT
for p in api web shared billing legacy-admin; do mkdir -p packages/$p; echo '{ "extends": "../../tsconfig.base.json", "include": ["src"] }' > packages/$p/tsconfig.json; done
cat > tsconfig.base.json <<'JSON'
{ "compilerOptions": { "strict": false, "noImplicitAny": true, "target": "ES2022", "module": "esnext", "moduleResolution": "bundler", "skipLibCheck": true } }
JSON
