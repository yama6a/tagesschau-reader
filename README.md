# tagesschau-reader

A static web page for the phone that lists tagesschau stories newest first and opens each one in a dialog.
The browser calls the tagesschau API and the ARD Mediathek API itself. There is no backend.

The page has two tabs. It always opens on Nachrichten.

- Nachrichten lists the stories. The bar with "Alle als gelesen markieren", "Gelesene anzeigen" and the
  settings belongs to this tab only.
- Videos lists the main Tagesschau and every Tagesthemen, newest first, and plays them in a dialog.

On Nachrichten:

- Onboarding picks categories and federal states. The choice, the read marks and the "Gelesene anzeigen"
  switch live in `localStorage`, all under the key prefix `tagesschau-reader.v1.`.
- A story counts as read when you open it, press its check button or scroll its row off the top of the
  window. A story you marked unread by hand stays unread when you scroll past it.
- A read story stays read when tagesschau updates it. An update keeps the `sophoraId` and gives the story a
  newer date. The page stores the `sophoraId` of every read story it lists, also after "Alle als gelesen
  markieren". It forgets a story 35 days after the last date it saw.
- An opened or checked story shrinks to a strip. A story you scrolled past dims and keeps its height, so the
  list does not jump. On the next load both are gone.
- The list pages back day by day as you scroll, about 30 days far.
- The list fetches the newest stories again every 2 minutes and when the tab becomes visible.

On Videos:

- A broadcast counts as watched when it starts to play. Its row then dims and stays in the list. The check
  button on the row marks it watched or unwatched by hand. The marks live in `localStorage` under
  `watchedIds`.
- The list pages back as you scroll. The ARD archive goes back years.
- The player offers HLS first and the MP4 of 720 lines second. The browser plays the first one it supports.

Risk: both APIs are unofficial. The tagesschau API is the one the tagesschau app uses (bund.dev
"tagesschau-api"). The ARD Mediathek API is the one ardmediathek.de uses. Either can change or close without
notice.

## Data sources

| Selection                               | Feed                                                                             |
| --------------------------------------- | -------------------------------------------------------------------------------- |
| Any category except Sport, or any state | `https://www.tagesschau.de/api2u/news`, one page per day                         |
| Sport                                   | `https://www.tagesschau.de/api2u/news?ressort=sport`, one page for about 30 days |

- The full feed holds every story the other ressort feeds hold, so it is the only feed for those categories.
  The sport feed holds stories the full feed lacks.
- Sport stories come with `ressort: null`. The page counts every story of the sport feed as Sport.
- A nationwide story shows only when its `ressort` is a selected category.
- A nationwide story with `ressort: null` counts as "Weitere". These are live blogs, culture stories,
  commentaries and interviews. The page drops the ones whose `detailsweb` holds `/wetter/`, `/korrespondenten/`
  or `/multimedia/livestreams/`. These are the weather pages, the ARD studio pages and the livestream pages.
- With two feeds, the list shows only stories newer than the oldest loaded story of the feed that reaches
  least far back. The order then stays the same when the next page arrives.

| Videos      | Feed                                                                                |
| ----------- | ----------------------------------------------------------------------------------- |
| Tagesschau  | `https://api.ardmediathek.de/page-gateway/widgets/ard/asset/<show ID>`, 50 per page |
| Tagesthemen | The same, with the Tagesthemen show ID                                              |

- The show IDs are the base64 of `crid://daserste.de/tagesschau` and `crid://daserste.de/tagesthemen`.
- The tagesschau API has no list of past broadcasts. Its search returns only the newest 50 hits.
- A show list also holds single reports, and the Tagesschau list holds every edition of the day. The page
  keeps a title that holds "tagesschau" and a time from 19:00 to 20:59, or "tagesthemen" and any time. Case,
  punctuation and other words do not matter. Examples: "tagesschau 20:00 Uhr, 21.11.2026" and
  "tagesthemen-extra 21:45 Uhr, 21.07.2024".
- A title with "Gebärdensprache" or "Einfache Sprache" is a repeat in sign language or plain language. The
  page drops it.
- The main Tagesschau is the only edition with a title time from 19:00 to 20:59. On a few days it moved, for
  example to 20:20 on 2 December 2025.
- The Videos list uses the same rule as two news feeds. It shows broadcasts down to the oldest loaded one of
  the show that reaches least far back.
- The dialog reads the streams and the topics from
  `https://api.ardmediathek.de/page-gateway/pages/ard/item/<id>`.

## Run locally

Node comes from `.nvmrc`.

```bash
npm ci
npm run dev
```

The checks CI runs:

```bash
npm ci && npm run lint && npm run format:check && npm run typecheck && npm test && npm audit --audit-level=high && npm run build
```

`npm run dev` sends no Content-Security-Policy. Only the image does, from `nginx.conf`.

## Deploy

- A push to `main` runs `.github/workflows/build-push.yaml`. It builds the image with the shared
  `docker-build-release` workflow and pushes it to `ghcr.io/yama6a/tagesschau-reader`.
- The `deploy` job then opens a PR in `pontiki-ab/offgrid-private` that sets the new tag in
  `argo_apps/workloads/charts/tagesschau-reader/values.yaml`. Argo CD rolls it out after that PR merges.
- The image is nginx-unprivileged on port 8080, user 101.
- `nginx.conf` holds the Content-Security-Policy. It names every image and media host the API returned.
  A new broadcaster host shows up as a missing image or a video that does not play. Add the host there.

| Secret           | Used by                                                      |
| ---------------- | ------------------------------------------------------------ |
| `DEPLOY_TOKEN`   | `deploy` job, to open the PR in `pontiki-ab/offgrid-private` |
| `RENOVATE_TOKEN` | `.github/workflows/renovate.yaml`                            |
