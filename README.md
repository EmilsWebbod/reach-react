# @ewb/reach-react

## Choosing what a form sends

`useFields` and `useCrud` send the whole form on POST and the edited keys on PATCH.

- Mark a field as form-only in the schema, and it is never sent:

  ```ts
  const schema = { __preview: { defaultValue: false, formOnly: true } };
  ```

- `omitKeys` does the same for a list of keys, for `useCrud` or on top of the schema.
- `parseBody(body, { method, id })` runs last on the body of a POST or PATCH. Return the body to send, for example to always add `_id`.
- A PATCH that only has form-only keys sends no request.
