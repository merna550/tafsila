# Workshop profile and public card (FR-WS-16, FR-WS-18)

One profile per workshop: name, contact, bio, specialties, price range, lead time and the settings other features read. Decision: [431](../../decisions/431-workshop-profile.md). Examples use the seeded pro user (`pro@tafsila.test`, slug `pro-workshop`).

## Read and change

```bash
curl "$API/api/workshop/profile" -H "Authorization: Bearer $TOKEN"
curl -X PUT "$API/api/workshop/profile" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"bio":"Abayas and evening dresses","priceMinPiastres":50000,"priceMaxPiastres":400000,"requestLinkEnabled":true}'
```

The first `GET` creates the profile from the account name with a slug like `workshop-1a2b3c4d`. `PUT` changes only the fields you send. Slug rules: 3 to 30 characters of `a-z`, `0-9` and `-`, not a reserved word (`WORKSHOP_SLUG_INVALID`, 422), not used by another workshop (`WORKSHOP_SLUG_TAKEN`, 409). Once `requestLinkEnabled` has been on, the slug is locked (`WORKSHOP_SLUG_LOCKED`, 409) so shared links keep working. A minimum above its maximum is a 400 naming the field.

## Stats

```bash
curl "$API/api/workshop/profile/stats" -H "Authorization: Bearer $TOKEN"
```

`deliveredPieces` (orders now delivered), `onTimePercent` (delivered on or before the due date, by the Cairo day of the move to delivered; `null` when no delivered order has a due date) and `clientsCount`. They are computed on every call and cannot be edited. The seed gives 1, 100 and 5.

## Public card

```bash
curl "$API/api/public/workshops/pro-workshop"
```

No account. Returns name, area, bio, specialties, price range, lead time, experience, bulk orders, stats and a `portfolio` list (empty until the portfolio issue). It never returns the phone, address, hourly rate or anything about clients. The link off or an unknown slug is 404; one address may send 30 requests a minute (`RATE_LIMITED`, 429).

## Under the hood

The public read calls `private.public_workshop(slug)` and the stats `private.workshop_stats(owner)`, both `security definer` and granted only to the API's own role; `anon` and `authenticated` cannot call them or read the table without RLS.
