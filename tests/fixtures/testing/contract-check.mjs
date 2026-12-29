// A tiny consumer-driven contract check: the consumer writes down the fields it
// reads and their types, the producer's real output is checked against that file.
// Extra fields are allowed (tolerant reader); missing or retyped ones are not.

export function checkContract(contract, message) {
  const problems = [];
  for (const [field, type] of Object.entries(contract.required)) {
    if (!(field in message)) {
      problems.push(`missing field "${field}" (consumer reads it as ${type})`);
      continue;
    }
    const value = message[field];
    const ok = type === "integer" ? Number.isInteger(value) : typeof value === type;
    if (!ok) problems.push(`field "${field}" is ${typeof value}, consumer expects ${type}`);
  }
  return problems;
}
