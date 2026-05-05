---
description: Forms with react-hook-form, Zod validation, and accessible
  error handling for React web applications.
level: atom
name: react-forms
---

# Forms

## Scope

Building validated, accessible forms in React (web) using
`react-hook-form` + `zod` + `@hookform/resolvers`.

Focus includes schema validation, accessibility, submission handling,
and error state management.

------------------------------------------------------------------------

## Signals

-   Creating login, signup, checkout, or data-entry forms
-   Adding field validation with error messages
-   Handling async submission and server errors
-   Managing disabled, loading, and success states

------------------------------------------------------------------------

## Rules

1.  Define Zod schema first, infer TypeScript type with `z.infer`.
2.  Use `zodResolver(schema)` with `useForm`.
3.  Use semantic HTML (`form`, `label`, `input`, `button`).
4.  Associate labels with inputs using `htmlFor` and `id`.
5.  Use `aria-invalid` and `aria-describedby` for accessibility.
6.  Disable submit button while form is submitting.
7.  Map server errors into form state using `setError`.
8.  Never manage each field with separate `useState`.
9.  Prevent double submission.
10. Always handle async errors explicitly.

------------------------------------------------------------------------

## Patterns

``` typescript
const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

type FormData = z.infer<typeof schema>;

const {
  register,
  handleSubmit,
  setError,
  formState: { errors, isSubmitting },
} = useForm<FormData>({
  resolver: zodResolver(schema),
});
```

``` tsx
<form onSubmit={handleSubmit(onSubmit)} noValidate>
  <label htmlFor="email">Email</label>
  <input
    id="email"
    type="email"
    {...register("email")}
    aria-invalid={!!errors.email}
    aria-describedby="email-error"
  />
  {errors.email && (
    <p id="email-error">{errors.email.message}</p>
  )}

  <button type="submit" disabled={isSubmitting}>
    Submit
  </button>
</form>
```

``` typescript
async function onSubmit(data: FormData) {
  try {
    await api.login(data);
  } catch (error) {
    setError("root", { message: "Authentication failed" });
  }
}
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ Manual `useState` per field → ✅ `useForm` with `register` or
    `Controller`
-   ❌ Custom inline validation logic → ✅ Zod schema with `zodResolver`
-   ❌ Missing labels → ✅ Proper `label` + `htmlFor`
-   ❌ Silent async failures → ✅ Explicit `setError` handling
