# Jelu (Reading page)

The [Reading page](../../src/routes/reading/+page.server.ts) shows books from a self-hosted [Jelu](https://github.com/bayang/jelu) instance. One service, `src/lib/services/jelu-api.ts`, owns all access to it: it reads the owner's books and finished reading events over Jelu's REST API, builds a reading summary and caches that in Redis for 12 hours. So a change in Jelu can take up to 12 hours to appear. The home page shows the three most recently updated books in progress from the same summary.

| Section | Rule |
|---|---|
| Currently Reading | The latest reading event is "currently reading", and no finish without a date is recorded. Most recently updated first |
| Recently Finished | The three latest finishes by finish date. On the same date, the one recorded or edited last comes first, then by title |
| Favorites | The Series and Universes listed in the repo, in that order, with their number of finished books. See [Favorites](#favorites) |
| Most Read | The five Series and three authors with the most finished books, each book once. Ties go to the higher average of your own ratings, then by name; entries without a rated book come after rated ones. A book counts for each of its Series and authors. Universes are not ranked |
| Books per Year | Finishes counted by the year of the finish date, as Jelu's API gives it. Years without any are left out |

Finishes without a date are left out of Recently Finished and Books per Year, but count in Favorites and Most Read. A book whose latest event is "dropped" is left out everywhere, even if it was finished before. Ratings only break ties: they are never shown, cached or sent to the browser. A section with nothing to show is left out, as is an empty Most Read ranking, and with none left the page says there are no books to show yet.

Covers go through `/api/books/covers/<file>`, so browsers never see the Jelu address. This repo is public: never commit the hostname or the token.

## Favorites

`FAVORITES` in `src/lib/constants/reading.ts` is the ordered list. To add, remove or move a favorite, edit it and release:

```ts
{ series: 'Silo' },
{ universe: 'Cosmere', coverBook: 'The Way of Kings' },
```

- `series` is the name of a Series in Jelu, `universe` a tag and `coverBook` a book title. All must match Jelu exactly, including capitals: "Robot" doesn't match "Monk and Robot". The Card shows the Series name or the tag.
- A changed list takes effect on release: the cache key includes a hash of it, so the summary is rebuilt. Browsers may still keep the page they have for up to 12 hours.
- **A Universe's books** are those with its tag. In Jelu, edit each book and add the tag, for example `Cosmere`, also when you add a new one later. That needs no change in the repo.
- **Count:** finished books, with or without a date, each once.
- **Cover:** a Series uses its lowest-numbered finished book, or the first by title when none has a number. A Universe uses its `coverBook`, which must be finished and have the tag. If that book has no cover, the Card shows the favorite's name instead.
- **Author:** whoever wrote the most of the finished books, or everyone tied for that.

A favorite without a finished book is left out. The log names it each time the summary is rebuilt.

## Token

In Jelu, open the API tokens page in your account settings and create a token with only the `reading:read` scope. It can list books and reading events and can't change anything. Jelu answers 403 on its stats endpoints whatever the scopes, so the site does its own counting.

## Settings

| Variable | Local | Production (Coolify) |
|---|---|---|
| `JELU_API_TOKEN` | Proton Pass item `Development/personal-website-jelu`, field `password`. Read only when `JELU_URL` is set. | Env var |
| `JELU_URL` | `.env.local`, see below | Env var. Base URL only, e.g. `https://jelu.example.com` |

Both are optional. With either unset, the Reading page says that reading data is unavailable, the home page leaves out Currently Reading, nothing is logged, and pages stay cacheable. Both are secrets to varlock: they are read at runtime, so a change needs a restart but not a rebuild, and a response that contains one is blocked.

To set `JELU_URL` locally, add a custom field named `url` to the Proton Pass item and put this in `.env.local`:

```
JELU_URL=protonPass(prod, pass://Development/personal-website-jelu/url)
```

Or write the address there directly. Keep the reference out of `.env.schema`: varlock fails on a reference it can't resolve, even for an optional setting, so it would break CI, production and anyone without Proton Pass. If you use `JELU_URL` without Proton Pass, set `JELU_API_TOKEN` in `.env.local` too.

## Troubleshooting

Look for `Jelu unavailable` and `Error fetching the reading summary` in the logs. They never include the token.

| Problem | Likely cause and fix |
|---|---|
| "Unavailable" on `/reading`, nothing in the logs | A setting is unset. Check both in Coolify and restart |
| `Jelu request failed: 401` | The token is wrong, expired or revoked. Create a new one, then update Proton Pass and Coolify |
| `Jelu request failed: 403` | The token lacks `reading:read` |
| `Jelu answered without a page of results`, or a JSON error | `JELU_URL` has a path, or a login proxy in front of Jelu answers for it |
| A timeout | Jelu is slow or down. The site waits 10 seconds in total; the home page renders without books after 2 |
| A book is missing from Currently Reading | Its latest reading event in Jelu must be "currently reading", and it must have no finished event without a date: Jelu keeps reporting such a book as in progress, so the site counts it as finished. To show a reread, give the earlier finish a date |
| A finished book is missing from Recently Finished or Books per Year | Its finished event needs an end date, and its latest event must not be "dropped" |
| `Favorites left out, no finished book in Jelu matches: …` | The name is misspelled in `FAVORITES`, or renamed in Jelu, or none of its books is finished |
| `Favorites whose cover book is not among their finished books: …` | Check the `coverBook` title, and that the book is finished and has the tag |
| A Universe counts too few books | A finished book lacks the tag |
| A Series or author ranks too low in Most Read, or twice | Its books must be finished, and name it the same way in Jelu |
| A dropped book still shows | Give the dropped event a date: Jelu doesn't treat an undated one as the latest event |
| No "Currently reading" on the home page | Nothing is in progress, or reading data is unavailable or took over 2 seconds to load: check `/reading`, which also fills the cache |
| No progress bar | Jelu has 0% or nothing recorded |
| A cover shows as broken | Jelu's `/files/<name>` must answer with an AVIF, GIF, JPEG, PNG or WebP image |
| An old cover | A replaced cover keeps its file name, and browsers keep it for a week |

To check the token and the address:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $JELU_API_TOKEN" "$JELU_URL/api/v1/userbooks?size=1"
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $JELU_API_TOKEN" "$JELU_URL/api/v1/reading-events/me?size=1"
# Expect: 200 twice
```

**Cool-down:** after a failed request the app leaves Jelu alone for 5 minutes (in memory). Failures are never cached, so once Jelu is back, wait that out or restart the app.

**Refresh now:** delete the cached summary in Redis: `redis-cli --scan --pattern 'personal-website:reading:*' | xargs redis-cli del`. Browsers may still keep the page they have.

## Related

- [Environment Configuration](./environment-config.md)
- [Infrastructure](./infrastructure.md)
