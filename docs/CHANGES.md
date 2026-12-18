# Change log

Every change made on the `jay` branch, newest first. Each entry says what the
app did **before**, what **changed**, and **why** (the benefit). Commit hashes
point at the commit that introduced the change.

The backend it talks to is `finzera-backend` on its `jay` branch. Its API is
described in that repo's `docs/ARCHITECTURE-AND-API-FLOWS.md`.

---

## 2026-12-19 — Catch the app up with the backend API

### 1. Expired logins are renewed while the app is open (`6a8c999`)

| | |
|---|---|
| **Before** | The app refreshed the access token only once, at start-up. If the token expired while the app was open, every request failed with 401 and the screens quietly showed empty data until the user signed out and back in. |
| **Change** | `src/api/client.ts` now catches a 401, asks `AuthContext` for a new token with the stored refresh token, and retries the request once. Parallel 401s share one refresh. If the refresh token is also rejected, the user is signed out. Start-up uses the same path. `AuthContext` also keeps `activeWorkspaceId` from the `tokenPayload` that `/auth/me` returns. |
| **Why** | Sessions keep working for the full 30-day refresh window, and an expired session ends cleanly on the sign-in screen instead of on broken screens. |

### 2. API client matches the backend's real shapes (`eaa2d50`)

| | |
|---|---|
| **Before** | `finance.ts` covered only a few endpoints. Summary types allowed a `totalExpenses` key the backend never sends, the bulk-create type had no `failed`, `listTransactions` could send only `limit` and `type`, and `me()` dropped `tokenPayload`. There were no clients for workspaces, billing, Ask history or feedback. |
| **Change** | `finance.ts` now has account and category create/edit/delete, the category tree, spend by category, transaction filters (account, category, type, date range) with `offset`, and the notes, tags, pending and recurring fields. Types match the controllers. New `workspace.ts`, `billing.ts` and `nl2sql.ts` cover the rest of the API. `errorMessage()` replaces the repeated `e instanceof ApiError ? … : …`. |
| **Why** | Screens can use every backend feature, and TypeScript catches shape mismatches instead of the user. |

### 3. Currency is a setting, default INR (`eaa2d50`)

| | |
|---|---|
| **Before** | New transactions, CSV imports and the auto-created Cash account were always `USD`, and amounts were formatted as US dollars, even though the sample data uses Indian labels such as UPI. |
| **Change** | New `SettingsContext` stores a currency (INR, USD, EUR, GBP, AED, SGD; default INR) in AsyncStorage. It is used for new transactions, new accounts and CSV imports, unless the chosen account has its own currency. `money()` uses it by default and formats INR with Indian digit grouping (₹1,00,000.00). Profile has a picker. |
| **Why** | Amounts are stored and shown in the user's real currency. |

### 4. CSV import reports the right rows and currency (`eaa2d50`)

| | |
|---|---|
| **Before** | (The mapping step itself was already written and is committed as `4d00485`.) Rows saved after mapping were always `USD`, and a failed mapped row was reported by its position in the bulk request, not its CSV row number. |
| **Change** | Mapped rows use the row's, the account's or the chosen currency. Bulk errors point at the original CSV row. |
| **Why** | Error messages match the file the user is looking at. |

### 5. Forgot password, reset password and email verification (`a001f7e`)

| | |
|---|---|
| **Before** | No way to recover a password or verify an email from the app. Profile only said "Email not verified yet". Register sent any password and showed the server's error. |
| **Change** | Login has "Forgot password?" which calls `POST /auth/forgot`. A reset screen takes the link from the email (or the bare token) and a new password and calls `POST /auth/reset`. A verify screen, opened from the Profile notice, calls `POST /auth/verify-email` and can resend with `POST /auth/resend-verification`. Register and reset check the backend's password rule first (8+ characters, upper, lower, digit). |
| **Why** | Locked-out users can get back in without support, and email ownership can be confirmed. The email links point at the web `baseUrl`, so pasting the link is the bridge until deep links exist. |

### 6. Ask explains limits, shows usage, and reads like an answer (`7540945`)

| | |
|---|---|
| **Before** | Running out of daily questions (429 `QUOTA_EXCEEDED`), Ask being off on the plan (403 `AI_DISABLED`), the feature flag (503) and the per-minute limit all showed one generic "Ask failed" alert. The quota in the reply was ignored. Result rows were dumped as raw JSON, and SQL was always shown. |
| **Change** | Each case gets its own message card, with a "See plans" button where upgrading helps. The screen shows "X of Y questions used today" from `metadata.quota` (the limit is loaded from `/billing/plan` before the first question). Rows render as a table, and a single value as one big number. SQL is behind "Show SQL". Cached answers are labelled. A new Ask history screen lists past questions from `/nl2sql/history` with 👍/👎 buttons that call `/nl2sql/feedback`. |
| **Why** | Users understand why Ask stopped and what to do, and answers are readable. Feedback improves the backend's examples. |

### 7. Manage accounts and categories (`16275ed`)

| | |
|---|---|
| **Before** | The only account was the auto-created "Cash" one, and categories could not be changed. |
| **Change** | New Accounts and Account form screens (type, currency, balance, bank, last 4 digits, delete) and Categories and Category form screens (tree view, colour, parent, delete). Built-in categories can only change colour, matching the backend's rules. Delete errors from the backend (account has transactions, category in use or has children) are shown as-is. |
| **Why** | Balances per bank account and card, and a category list that fits the user's spending. |

### 8. Richer transactions, filters, paging and spend by category (`46288a4`)

| | |
|---|---|
| **Before** | Add and Edit had separate copies of the same form, showed only the first 12 categories, always used the first account, and had no notes, tags, pending or recurring. Edit silently set a category on uncategorised transactions. Activity loaded the newest 50 with a type filter only. Home had no category breakdown. |
| **Change** | New shared `TransactionForm` with an account picker (when there is more than one), every category shown as "Parent › Child", and optional notes, tags, pending and recurring. Edit keeps "no category". Activity adds period (this month, 30 days, this year, all), account and category filters, a total count, and loads 30 more rows as you scroll. Home shows this month's top spending categories from `/transactions/summary/categories`. |
| **Why** | Uses the full transaction model, avoids silent data changes, scales past 50 transactions, and answers "where did my money go?" at a glance. |

### 9. Workspaces, members and invites; plan and upgrade (`ed84e15`)

| | |
|---|---|
| **Before** | Profile showed `workspaces[0]`, which is not necessarily the workspace the session uses. There was no way to create workspaces, see or invite members, change roles, see the plan's limits, or upgrade. |
| **Change** | Profile shows the active workspace (from the token) and links to the new screens. Workspaces lists every workspace, marks the active one, and creates new ones. Workspace detail lets owners and admins rename, invite by email with a role, change roles and remove members, and lets the owner delete. A workspace with a pending invite shows "Accept invite". Plan shows the current plan and its limits and, on Free, "Upgrade to Pro", which opens the Stripe checkout URL from `/billing/checkout` in the browser. The plan reloads when the user comes back. |
| **Why** | Families and teams can share a ledger, and users can see and lift their Ask limit. |

---

## Not built, because the backend can't do it yet

| Gap | Effect in the app |
|---|---|
| No endpoint to switch workspaces. The token always holds the first joined workspace. | The app can manage any workspace's members, but money screens always show the active one. Workspaces says so. |
| `POST /nl2sql/query` returns no `traceId`. | Feedback is given from Ask history, not on the fresh answer. |
| The analytics consumer that writes `nl2sql_analytics` isn't started. | Ask history may stay empty until the backend wires it. |
| Viewers can still edit ledger data. | The app doesn't hide edit buttons by role, because the server would allow the edit anyway. |
| Email links point at a web URL, with no app deep link. | Users paste the link into the reset and verify screens. |

## Checks

- `npx tsc --noEmit` passes.
- `npx expo export --platform android` bundles without errors.
- `npx expo lint` wasn't run: the project has no ESLint setup, and running it would add config files and dependencies.
- Nothing was tested on a device or against a running backend.
