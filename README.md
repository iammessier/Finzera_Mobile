# Finzera Mobile

Expo React Native soft-launch MVP for [Finzera](https://github.com/iammessier/Finzera) backend.

## Soft-launch scope (A+A)

- Auth: register / login / secure token store / session restore
- Tabs: Home · Activity · Ask · Add · Profile
- Accounts + transactions (auto-creates Cash account on first add)
- Month summary on Home
- NL2SQL Ask (Gemini free tier on the API)
- Dark Gen-Z mint/coral UI, Apple HIG-sized type and ≥48 hit targets
- CSV import (Profile → Import CSV); optional category column matches seeded names

## Prerequisites

1. Backend running locally on port `3000` with `/api/v1`
2. Node 20+ recommended
3. Expo Go (or simulator)

## Setup

```bash
cd finzera-mobile
npm install
npx expo start
```

### API URL

Default:

| Platform | Base URL |
|----------|----------|
| iOS sim / web | `http://localhost:3000/api/v1` |
| Android emulator | `http://10.0.2.2:3000/api/v1` |

Override with:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.10:3000/api/v1 npx expo start
```

(Use your machine LAN IP for a physical device.)

## Demo flow

1. Create account (password: 8+, upper, lower, number)
2. Home shows empty month net → Add a spend
3. Activity filters Spend / Income
4. Ask: “How much did I spend this month?”
5. Profile → Import CSV (sample or file) → Activity
6. Profile shows workspace + accounts; sign out

## Scripts

```bash
npx tsc --noEmit
npx expo start
npx expo start --android
npx expo start --ios
```

## Notes

- Navigation uses React Navigation (tabs + auth stack), not Expo Router — intentional for this MVP.
- Soft-launch quotas / email verify live on the backend; the app surfaces unverified email on Profile.
