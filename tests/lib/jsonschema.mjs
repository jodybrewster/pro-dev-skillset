// A small JSON Schema checker for the keywords docs/schemas/*.json use: type, const, enum, required,
// properties, additionalProperties false, items, minItems, minLength, minimum, maximum, pattern and oneOf.
// Returns a list of problems, empty when the value fits. No dependencies, like the rest of tests/.

const kind = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v);
const isType = (v, t) => (t === "number" ? typeof v === "number" : t === "integer" ? Number.isInteger(v) : kind(v) === t);

export function validate(value, schema, at = "$") {
  const out = [];
  if (schema.oneOf) {
    const fits = schema.oneOf.filter((s) => validate(value, s, at).length === 0).length;
    if (fits !== 1) out.push(`${at}: matches ${fits} of the oneOf options, expected exactly 1`);
  }
  if ("const" in schema && JSON.stringify(value) !== JSON.stringify(schema.const)) out.push(`${at}: must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) out.push(`${at}: ${JSON.stringify(value)} is not one of ${schema.enum.join(", ")}`);
  if (schema.type) {
    const types = [].concat(schema.type);
    if (!types.some((t) => isType(value, t))) return [...out, `${at}: expected ${types.join(" or ")}, got ${kind(value)}`];
  }
  if (typeof value === "string") {
    if (schema.minLength != null && value.length < schema.minLength) out.push(`${at}: shorter than ${schema.minLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) out.push(`${at}: ${JSON.stringify(value)} does not match ${schema.pattern}`);
  }
  if (typeof value === "number") {
    if (schema.minimum != null && value < schema.minimum) out.push(`${at}: below ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) out.push(`${at}: above ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) out.push(`${at}: fewer than ${schema.minItems} items`);
    if (schema.items) value.forEach((v, i) => out.push(...validate(v, schema.items, `${at}[${i}]`)));
  }
  if (kind(value) === "object") {
    for (const k of schema.required ?? []) if (!(k in value)) out.push(`${at}: missing ${k}`);
    const props = schema.properties ?? {};
    for (const [k, v] of Object.entries(value)) {
      if (k in props) out.push(...validate(v, props[k], `${at}.${k}`));
      else if (schema.additionalProperties === false) out.push(`${at}: unknown key ${k}`);
    }
  }
  return out;
}
