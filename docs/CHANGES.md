# Change log

Every change made on the `jay` branch, newest first. Each entry says what the
app did **before**, what **changed**, and **why** (the benefit). Commit hashes
point at the commit that introduced the change.

The backend it talks to is `finzera-backend` on its `jay` branch. Its API is
described in that repo's `docs/ARCHITECTURE-AND-API-FLOWS.md`.

---

## 2026-12-19 — Import a bank statement and review only the unsure rows

Needs the backend's statement import (`finzera-backend`, branch `jay`, migration `0005`).

### 16. Statement upload failed on phones ("Could not upload the statement")

| | |
|---|---|
| **Before** | On iOS and Android the file was added to the upload as React Native's `{ uri, name, type }` object. This Expo version replaces the global `fetch` with `expo/fetch`, which cannot send that kind of part: it threw "Unsupported FormDataPart implementation" before any request left the phone, and the screen only said "Could not upload the statement." The web version uses the browser's own file object, so it worked there. |
| **Change** | On phones the file is now added as an `expo-file-system` `File`, which `expo/fetch` can send (it reads the bytes and uses the file's name and type). The error alert now includes the actual reason, e.g. "Network request failed". |
| **Why** | Uploading works from the phone app, and if something else goes wrong the message says what. |

### 14. Upload any bank statement

| | |
|---|---|
| **Before** | The only import was "Import CSV" on the Profile tab, which needed a CSV in one strict format (`date, amount, type, description`). A statement from the bank had to be rebuilt by hand first. |
| **Change** | New screen **Import bank statement** (`src/screens/ImportStatementScreen.tsx`), opened from Profile ("Import bank statement") and from the Add tab ("Have a bank statement? Import it"). Pick a PDF, Excel, CSV or photo of the statement, choose the account it belongs to, and choose when to be asked about categories (below 70%, 80% or 90% confidence; 80% by default, from the backend). A password-protected PDF shows a password field and tries again; a wrong password says so. The screen also lists recent statements, so one left in review can be reopened. Uploads go out as `multipart/form-data` (`src/api/statements.ts`); `api()` in `src/api/client.ts` now leaves the Content-Type to `fetch` when the body is a `FormData`, so the file boundary is set correctly. The strict CSV import is still there. |
| **Why** | People can import the file their bank gives them, in the format it comes in. |

### 15. Review screen

| | |
|---|---|
| **Before** | — |
| **Change** | New screen **Review statement** (`src/screens/StatementReviewScreen.tsx`). While the backend reads the file it shows what it is doing ("Reading your statement…", then "Sorting transactions into categories… 12 of 30 done") and polls every 1.5 s. Then it shows how many rows were found, how many were sorted automatically, how many need the user, how many look already imported, and any warnings (OCR, balances that did not add up). It opens on **Needs review**, with **All** and **Duplicates** one tap away. Each row shows date, amount (money in in mint), the merchant, the bank's narration, the suggested category and why ("Matched by name · 90%", "You filed this before · 94%", "AI guess · 62%", "No guess"). Tapping a row lets the user pick a category, switch money in/out, or skip it. Rows already imported start skipped and can be included. **Import N transactions** sends every decision; rows left without a category get a confirmation first. After import an alert says how many were imported, skipped, and how many merchants were remembered for next time, and the app goes to Activity. **Discard statement** throws the rows away. |
| **Why** | The user only has to look at the handful of rows the system is unsure of, instead of every row, and their corrections are learned for the next statement. |

**Checked:** typecheck and lint are clean for the new and changed files. I ran it in a browser (Expo web, phone-sized) against the local backend and Ollama: uploaded the password-protected sample PDF, got the password prompt, unlocked it, 29 of 30 rows were sorted automatically, picked a category for the one row in review, imported 30 transactions, and they showed in Activity with readable names ("Swiggy Instamart", "Rapido"). Uploading the same statement again as Excel showed all 12 rows as already imported and skipped.

---

## 2026-12-19 — Bugs found by running the app against the backend

I ran the app in a browser (Expo web, phone-sized window) against the local
backend and went through register, sign-in, add/edit/delete, Activity filters,
Ask, accounts, categories, workspaces, plan, CSV import with mapping, sign-out,
forgot/reset password, and a broken access token.

### 10. The app runs in a browser (`3698c2b`)

| | |
|---|---|
| **Before** | `react-dom` and `react-native-web` weren't installed, so `expo start --web` couldn't run. Even with them, `expo-secure-store` has no web version (the login couldn't be saved), and react-native-web's `Alert.alert` does nothing, so every "Saved", error and "Delete?" confirmation silently vanished. |
| **Change** | Added the Expo web dependencies. New `src/auth/tokenStorage.ts` keeps tokens in SecureStore on phones and AsyncStorage on web. New `src/utils/webAlert.ts` (installed from `index.ts`, web only) maps `Alert.alert` to the browser's alert, confirm and prompt. |
| **Why** | The app can be tested in a browser in seconds, and it behaves the same there as on a phone. Phones are unchanged. |

### 11. Typed text was nearly invisible in light mode (`fea0d74`)

| | |
|---|---|
| **Before** | `Input` picked its text colour from the phone's light/dark setting. The app is always dark, so on a phone in light mode everything typed was dark navy on a dark field. |
| **Change** | Inputs always use the app's light text and muted placeholder colours. |
| **Why** | Users can read what they type, whatever their phone setting. |

### 12. Editing a transaction with tags crashed; dates could shift a day (`90288dc`)

| | |
|---|---|
| **Before** | The API returns `tags` as one string (`"test,qa"`), but Edit called `.join()` on it, so any transaction with tags failed to open ("Could not load transaction"). Dates arrive as midnight UTC (`2026-12-19T00:00:00.000Z`); parsing them as local time showed and saved the previous day for anyone west of UTC. |
| **Change** | `tagsToText()` accepts a string or an array. `toYmd()` and `shortDate()` take the calendar day straight from midnight-UTC timestamps. |
| **Why** | Tagged transactions can be edited, and the date shown is the date saved, in any time zone. |

### 13. Smaller fixes (`07cd1ac`)

| Before | Change | Why |
|---|---|---|
| Activity reloaded categories and accounts on every filter tap, and Profile and Ask refetched data they already had. Together with the backend's limit of 100 requests per 15 minutes, a few minutes of use got every request rejected with 429. | Activity loads filter options once per visit. Profile no longer reloads the user on every visit. Ask loads the plan once. | Fewer requests, so normal use stays under the limit. (The limit itself is a backend setting, see below.) |
| When loading failed (offline, 429), Home showed ₹0.00 and "No moves yet", and Activity showed "Nothing here". | Both show what went wrong and "Pull down to try again". | A failed load no longer looks like an empty account. |
| Spend by category only counted transactions with a category, so the bars didn't add up to "Out". | Adds an "Uncategorised" row for the difference. | The breakdown matches the total. |
| Spending from the auto-created Cash account (opening balance 0) makes its balance negative. Editing that account then failed, because the form re-sent the negative balance and the backend only accepts zero or more. | The balance is only sent when the user changes it. | Accounts with a negative balance can be renamed or edited. |
| Inviting an email with no Finzera account showed "User with this email not found". | Says to ask them to sign up first, then invite again. | Users know what to do next. |
| Profile showed "Free Plan · 20 Ask Questions A Day" (every word capitalised). | Only the plan name is capitalised. | Reads normally. |
| Ask table headers were cut off after one line ("TRANSACTION C…"). | Headers wrap to two lines. | Column names are readable. |

### Backend issues found while testing (not changed here)

| Issue | Effect |
|---|---|
| `RATE_LIMIT_MAX_REQUESTS=100` per 15 minutes, per IP, across the whole API. Each screen makes 2 to 4 requests. | Active users, or several people behind one Wi-Fi, get 429s quickly. Something like 1000 is more realistic for an app. |
| `/auth/refresh` shares the auth limiter (10 per 15 minutes). | Sign-ins and token refreshes compete for the same 10 slots. |
| `/transactions/summary/categories` uses an inner join on categories. | Uncategorised spend is missing (the app now fills it in). |
| `tags` is accepted as an array but returned as a comma-separated string. | Clients have to handle both. |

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
- At first nothing was tested on a device or against a running backend. The 2026-12-19 bug-fix section above records the browser run and what it found.
