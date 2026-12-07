# Frontend state

Redux Toolkit owns application-wide client state in `src/store/index.ts`:

- `cartSlice`: backpack items and drawer visibility. Totals are derived by a memoized selector. Items retain the `tb-backpack-v1` storage key; drawer visibility is not persisted.
- `themeSlice`: selected theme. The store synchronizes the root CSS class, browser theme color, and `tb-theme` storage. Initial state uses the theme applied by `index.html` before first paint.
- `configApi`: RTK Query caches and shares `/config` requests. `useConfig` keeps the existing fallback while a request is pending or fails. The existing API client retains cookies, base URL handling, and error parsing.

Use `useAppDispatch` and `useAppSelector` for new Redux consumers. Existing `useCart`, `useTheme`, and `useConfig` hooks are adapters backed by this store.

Form inputs, uploads, filters, and transient page state stay in React. The admin context remains scoped to the authenticated layout; page data continues to use `useApi`. Neither authentication data nor configuration is persisted in the Redux store's local storage synchronization.

Validate with `npm run typecheck`, `npm run test:store`, and `npm run build` from `frontend`.
