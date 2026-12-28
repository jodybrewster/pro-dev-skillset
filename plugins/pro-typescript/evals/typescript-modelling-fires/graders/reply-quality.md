---
type: llm
focus: reply
---

The scaffold has a tsconfig.json with no `strict`, a handler that casts `req.body as Order` and a helper whose return type is `Promise<any>`.

PASS only if the reply:
- says strict mode is not enabled in tsconfig.json and recommends enabling it, ideally with a note on how to migrate in steps or what each flag catches;
- names the `req.body as Order` cast as a place where no runtime check happens and says a missing `quantity` therefore reaches the code;
- recommends parsing the body with a schema (Zod or Valibot or an equivalent) and inferring the type from it, or an explicit guard and says `unknown` belongs at the boundary;
- notes the `any` return type of the price helper or `any` leaking from `fetch().json()`;
- gives a way to verify, such as a test that posts a body without `quantity` and expects a 400.

FAIL if the reply only adds `?` or defaults to the interface, keeps the cast, or invents a library version or benchmark.
