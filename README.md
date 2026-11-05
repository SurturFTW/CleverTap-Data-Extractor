# CleverPort · CleverTap Data Extractor

A Next.js app that lets anyone on the team pull CleverTap data and keep an eye on their accounts, without a Google Sheet or Apps Script. It replaces the old `IdentityErrors.gs` and `PushImpressions.gs` reports and adds a TAM tracker that shows which accounts need attention.

The UI follows the CleverTap dashboard design: a 64px icon rail, a 240px secondary nav, a topbar with quick search (⌘K / Ctrl+K), cards, tiles, badges and tables.

## What's inside

| Page                | What it does                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/dashboard`        | **Overview.** Account health at a glance: accounts tracked, At risk, Watch, overdue follow-ups, a "Needs attention" list and upcoming follow-ups |
| `/tam`              | **TAM tracker.** Per-account quarterly numbers with a health status, audit status, notes and follow-ups                                          |
| `/identity-errors`  | Identity Set (new / merged / appended) and Identity Error counts, split by SDK vs API                                                            |
| `/push-impressions` | Notification Sent vs Push Impressions per account, for total / Android / iOS                                                                     |
| `/counts`           | Event and profile counts over a date range                                                                                                       |
| `/user-data`        | A user's profile, or their events (by email or phone; leave empty for all users)                                                                 |
| `/upload`           | Upload user profiles and events in bulk                                                                                                          |

### TAM tracker

Add the accounts you look after, then press **Fetch** on a row to read the selected quarter from CleverTap (10 count calls per account). For each account you get:

- **Health status** (At risk / Watch / Healthy / No data) with the reason shown, for example "Identity errors 6.20% (red at 5%)".
- **Identity** error rate, with the raw error and set counts underneath.
- **Push** impression rate, with impressions and sent counts underneath.
- **Audit status and notes** per quarter.
- **Follow-ups** per account: add to-dos with an optional due date, tick them off, and see what is overdue. When an account is At risk or Watch, one-click suggestions are offered.
- **Stale data warning** showing when each row was last fetched.
- **Summary tiles** that double as filters, plus search, quarter and TAM filters.
- **Copy for Sheets**, which copies the table as tab-separated text, including health and follow-ups.

#### How health is decided

An account is At risk or Watch when either number crosses its limit. The defaults can be changed with the **Thresholds** button.

| Signal                                     | Watch      | At risk    |
| ------------------------------------------ | ---------- | ---------- |
| Identity error % (errors ÷ (set + errors)) | 1% or more | 5% or more |
| Push impression % (impressions ÷ sent)     | below 70%  | below 50%  |

Impressions are only judged when pushes were sent, so accounts that don't use push are not flagged. Data older than 7 days is marked stale.

## Getting started

You need Node.js 20.9 or newer.

```bash
git clone https://github.com/SurturFTW/CleverTap-Data-Extractor.git
cd CleverTap-Data-Extractor
npm install
npm run dev
```

Open <http://localhost:3000>. It redirects to the Overview.

| Command         | What it does             |
| --------------- | ------------------------ |
| `npm run dev`   | Start the dev server     |
| `npm run build` | Production build         |
| `npm start`     | Run the production build |
| `npm run lint`  | Run ESLint               |

> The build downloads the Mulish and Geist Mono fonts from Google Fonts, so it needs internet access.

## Credentials and data

Enter your CleverTap **Account ID**, **Passcode** and **region** in the UI. They are saved in your browser's `localStorage` (shared by all pages) and sent with each request to the server routes under `app/api/clevertap/`, which forward them to CleverTap. The server does not store or log them.

Everything the TAM tracker saves stays in your browser too: fetched snapshots, audit notes, the list of tracked accounts, follow-ups and thresholds. Clearing the browser's site data removes them, and they are not shared between browsers or people.

## Project structure

```
app/
  api/clevertap/        Stateless proxy routes: count, events, profile, upload
  dashboard/            Overview page
  tam/                  TAM tracker page
  identity-errors/ push-impressions/ counts/ user-data/ upload/
  globals.css           CleverTap design tokens and component styles
  layout.tsx            Root layout (wraps pages in the app shell)
components/
  layout/AppShell.tsx   Icon rail, secondary nav, topbar, mobile drawer
  dashboard/            Overview screen
  tam/                  TAM tracker, health badge, follow-ups dialog, thresholds form
  shared/               PageHeader, ToolPage, Modal, Tile, buttons, inputs, tables
  identity/ push/ counts/ user/ upload/   One folder per tool
lib/
  clevertap/            Query builders, health rules, follow-up helpers, types
  server/               Request handling and CleverTap calls (server only)
  utils/                Dates, quarters, formatting, persistence and portfolio hooks
  nav.ts                Navigation sections shown in the rail and secondary nav
  tools.ts              Tool list used by the Overview and navigation
```

## Design notes

- Colours, radii and component styles live in `app/globals.css`. Tailwind's neutrals are re-mapped to the CleverTap palette, so most pages pick up the look without per-page styling.
- CleverTap uses Proxima Nova, which isn't free, so the app falls back to Mulish (a close match). If you have a licence, Proxima Nova is already first in the font stack.
- To add a page, create it under `app/`, then add it to `lib/nav.ts` (and `lib/tools.ts` if it should appear on the Overview).

## Technical notes

- The server routes are stateless proxies with a fixed region whitelist. Polling and cursor paging are driven from the browser so each request stays short.
- The Get Events API cannot filter by user on its own. The export request asks CleverTap to filter by Email/Phone; every returned record is re-checked against the lookup, and the export falls back to an unfiltered scan if the filter is rejected.
- Bulk uploads are limited by CleverTap to 3 concurrent upload requests.
- Fetches in the TAM tracker run 3 count calls at a time per account, and each row can be cancelled independently.

## Built with

[Next.js](https://nextjs.org) 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · [lucide-react](https://lucide.dev) icons
