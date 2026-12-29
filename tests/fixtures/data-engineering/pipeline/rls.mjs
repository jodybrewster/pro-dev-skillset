// A row-level access boundary in the model layer: a role is a filter on a dimension attribute.
// Same idea as a Power BI RLS role, with the same default-deny stance for anything not mapped.
export const ROLES = {
  "north-manager": { regions: ["North"] },
  "south-manager": { regions: ["South"] },
  finance: { regions: ["*"] },
};

// null means unrestricted (an owner or an editor, which RLS does not apply to in Power BI).
export function regionsFor(roleName) {
  if (roleName === null || roleName === undefined) return null;
  const role = ROLES[roleName];
  return role ? role.regions : []; // an unknown role sees nothing
}

export const allows = (regions, region) => regions === null || regions.includes("*") || regions.includes(region);
