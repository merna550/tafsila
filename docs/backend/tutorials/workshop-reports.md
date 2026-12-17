# Workshop reports (issue #449)

Client statement, measurement card and workshop income, with a number per report. Amounts are integer piastres; days are Cairo days (`YYYY-MM-DD`).

```bash
# What would the statement of one client for December show? Nothing is stored, no number is taken.
curl -X POST "$API/api/reports/preview" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"kind":"client_statement","clientId":"'$CLIENT'","from":"2026-12-01","to":"2026-12-31","include":{"notes":false}}'
# Issue it: the same data plus a number 2026/001 (the Cairo year of the issue day, then a sequence per workshop and year)
curl -X POST "$API/api/reports" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"kind":"client_statement","clientId":"'$CLIENT'","from":"2026-12-01","to":"2026-12-31","sentVia":"whatsapp"}'
# Previous reports, newest first, and one of them opened again (today's data, the stored number, period and options)
curl "$API/api/reports?limit=20" -H "Authorization: Bearer $TOKEN"
curl "$API/api/reports/$REPORT" -H "Authorization: Bearer $TOKEN"
```

Kinds: `client_statement` and `measurement_card` need `clientId`; `workshop_income` must not have one. `team_production` is refused (400) until the team screens exist. The period is at most 366 days and `from` is not after `to`. `include` keys (`orders`, `payments`, `totals`, `notes`) are all on by default; a part that is off comes back as `null`; unknown keys are refused.

Permissions: `reports` for everything, plus `money` for the statement and the income (403 `FORBIDDEN` without them). Another workshop's client answers 404 `NOT_FOUND`, another workshop's report id 404 `REPORT_NOT_FOUND`. A failed issue (for example an unknown client) takes no number. The log is never edited or deleted, so a number is never reused.
