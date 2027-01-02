# DASH API contract

The API uses camelCase JSON property names and numeric IDs. The source of truth is
the controllers and models in `DASH-API`.

## Find a user's couple

`GET /couple/find/{userId}` returns `{ "coupleId": 123 }` when the user
belongs to a couple, or `404 Not Found` when no couple is found.

## Shared anniversary

`GET /couple/{userId}` includes nullable `createdDate` and `anniversaryDate` fields.
`anniversaryDate` is a calendar date (`YYYY-MM-DD`), not a timestamp. An unset
anniversary falls back to `createdDate` when it is available. Legacy couples
without a recorded creation date can set an anniversary to show the counter.

`PATCH /couple/{coupleId}/anniversary` accepts
`{ "userId": 1, "anniversaryDate": "2022-05-14" }` and returns
`{ "anniversaryDate": "2022-05-14" }`. Send an explicit `null` to clear it.
Invalid or future dates return `400`; a missing couple or nonmember ID returns
`404`. The member check uses the API's existing numeric user IDs and does not
authenticate the caller.

Deploy the API and apply its EF Core migration before using Couple Settings in the app.
DASH-API applies migrations at startup. The migration expects the checked-in legacy
`Couples` schema and leaves missing creation dates unset rather than inventing them.

## Get questions

`GET /questions` returns up to 20 questions, newest first:

```json
[
  {
    "questionId": 123,
    "date": "2026-01-15T10:30:00Z",
    "text": "What was your favorite memory together?"
  }
]
```

## Get answers

`GET /question/{questionId}/answers` returns all answers for the question, not
just those belonging to the current couple:

```json
[
  {
    "answerId": 456,
    "questionId": 123,
    "userId": 1,
    "text": "Our trip together."
  }
]
```

## Submit an answer

`POST /question/{questionId}/answer?userId={userId}&text={text}` accepts the
user ID and URL-encoded answer text as query parameters and returns no answer
object. Fetch the answers again to retrieve the stored answer.
