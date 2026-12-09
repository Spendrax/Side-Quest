# Side Quest

A GTA-style mission app for two (or up to 5): one person posts a mission ("I want something to drink"),
picks how much it's worth (1–3 hearts) and where it is on a live map; the other gets a notification,
sees the pin, sees each other's blip, and checks it off.

**App:** https://spendrax.github.io/Side-Quest/

Free stack: **GitHub Pages** (the app) + **Supabase** free plan (accounts, database, live updates, push sender)
+ **OpenStreetMap** (map tiles) + **Photon** (address search).

## How it's organised

| Folder | What's in it |
| --- | --- |
| `src/components/` | Screens and pieces: `Login`, `CrewSetup`, `MissionHQ` (main screen), `MissionMap`, `MissionList`, `MissionForm`, `AddressSearch` |
| `src/hooks/` | Data and device logic: sign-in, crew, live missions, live blips, location sharing, notifications, the mission draft |
| `src/lib/` | Supabase client, types, address search, notification call, toasts |
| `src/config.ts` | Supabase project URL + publishable key (public, safe to commit) |
| `public/sw.js` | Service worker that shows notifications |
| `supabase/schema.sql` | Tables, row level security (each crew only sees its own data) and the database actions |
| `supabase/functions/push/` | Edge function that sends the notifications |
| `.github/workflows/deploy.yml` | Builds and publishes to GitHub Pages on every push to `main` |

## Run locally

```bash
npm install
npm run dev
```

## Limits of the free setup

- Location only updates while the app is open on screen (web apps can't track in the background).
- iPhone notifications need iOS 16.4+ and the app added to the Home Screen.
- Supabase pauses a free project after about a week with no use; open the dashboard and press **Restore** if that happens.
