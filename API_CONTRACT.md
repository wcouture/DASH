# DASH Daily Questions API

The API uses camelCase JSON property names and numeric IDs. The source of truth is
the controllers and models in `DASH-API`.

## Find a user's couple

`GET /couple/find/{userId}` returns `{ "coupleId": 123 }` when the user
belongs to a couple, or `404 Not Found` when no couple is found.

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
