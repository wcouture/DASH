# DASH Daily Questions API Contract

This document specifies the exact API endpoints and data models required for the daily questions feature implementation.

## Base URL
```
https://dash.willc-dev.net
```

## Endpoints

### 1. Get Questions for a Couple

**Endpoint:** `GET /couple/{coupleId}/questions`

**Description:** Retrieves all daily questions available for a specific couple.

**Parameters:**
- `coupleId` (path, required): The ID of the couple

**Response:** `200 OK`
```json
[
  {
    "QuestionId": "q-123",
    "Text": "What's one thing you appreciate about your partner?",
    "CreatedAt": "2024-01-15T10:30:00Z"
  },
  {
    "QuestionId": "q-124",
    "Text": "What was your favorite memory together?",
    "CreatedAt": "2024-01-16T10:30:00Z"
  }
]
```

**Error Cases:**
- `404 Not Found`: Couple not found
- `400 Bad Request`: Invalid coupleId format

---

### 2. Get Answers for a Question

**Endpoint:** `GET /question/{questionId}/answers`

**Description:** Retrieves all answers submitted for a specific question (including both users in the couple).

**Parameters:**
- `questionId` (path, required): The ID of the question

**Response:** `200 OK`
```json
[
  {
    "AnswerId": "a-456",
    "QuestionId": "q-123",
    "UserId": "user-001",
    "Answer": "I love how supportive they are.",
    "AnsweredAt": "2024-01-15T14:30:00Z"
  },
  {
    "AnswerId": "a-457",
    "QuestionId": "q-123",
    "UserId": "user-002",
    "Answer": "Their sense of humor makes me smile every day.",
    "AnsweredAt": "2024-01-15T15:45:00Z"
  }
]
```

**Edge Cases:**
- Returns empty array `[]` if no answers exist yet
- May return 1 or 2 answers depending on who has answered

**Error Cases:**
- `404 Not Found`: Question not found

---

### 3. Submit Answer to Question

**Endpoint:** `POST /question/{questionId}/answer`

**Description:** Submits a new answer to a question for the current user.

**Parameters:**
- `questionId` (path, required): The ID of the question

**Request Body:**
```json
{
  "QuestionId": "q-123",
  "UserId": "user-001",
  "Answer": "I appreciate their kindness and understanding."
}
```

**Response:** `201 Created`
```json
{
  "AnswerId": "a-458",
  "QuestionId": "q-123",
  "UserId": "user-001",
  "Answer": "I appreciate their kindness and understanding.",
  "AnsweredAt": "2024-01-16T10:00:00Z"
}
```

**Validation:**
- `Answer` field must not be empty
- `Answer` should have reasonable length (suggested: min 1, max 2000 characters)
- `QuestionId` must be valid
- `UserId` must be valid

**Error Cases:**
- `400 Bad Request`: Missing or invalid fields
- `404 Not Found`: Question or user not found
- `409 Conflict`: User already answered this question (should use PUT instead)

---

### 4. Update Answer to Question

**Endpoint:** `PUT /question/{questionId}/answer/{answerId}`

**Description:** Updates an existing answer submitted by the current user.

**Parameters:**
- `questionId` (path, required): The ID of the question
- `answerId` (path, required): The ID of the answer to update

**Request Body:**
```json
{
  "QuestionId": "q-123",
  "UserId": "user-001",
  "Answer": "Updated answer text with more detail."
}
```

**Response:** `200 OK`
```json
{
  "AnswerId": "a-458",
  "QuestionId": "q-123",
  "UserId": "user-001",
  "Answer": "Updated answer text with more detail.",
  "AnsweredAt": "2024-01-16T10:00:00Z"
}
```

**Validation:**
- `Answer` field must not be empty
- `AnswerId` must correspond to an existing answer
- User can only update their own answers

**Error Cases:**
- `400 Bad Request`: Missing or invalid fields
- `403 Forbidden`: User attempting to update another user's answer
- `404 Not Found`: Answer or question not found
- `422 Unprocessable Entity`: Answer belongs to different question

---

## Data Model

### Question
```typescript
{
  QuestionId: string,      // Unique identifier
  Text: string,            // Question text
  CreatedAt: string        // ISO 8601 timestamp
}
```

### QuestionAnswer
```typescript
{
  AnswerId: string,        // Unique identifier
  QuestionId: string,      // Reference to question
  UserId: string,          // Reference to user who answered
  Answer: string,          // Answer text
  AnsweredAt: string       // ISO 8601 timestamp
}
```

## Authentication

All endpoints require the user to be authenticated. Authentication details should match the existing registration/authentication system in DASH-API.

## Rate Limiting

Suggested rate limits:
- Reading endpoints: 100 requests/minute per user
- Writing endpoints: 20 requests/minute per user

## Caching Recommendations

- Questions list: Cache for 24 hours (questions don't change frequently)
- Answers: Cache for 5-10 minutes (answers can be updated frequently)

## Error Responses

All error responses should follow this format:

```json
{
  "error": "Error type",
  "message": "Human-readable error message",
  "code": "ERROR_CODE"
}
```

Example:
```json
{
  "error": "Validation Error",
  "message": "Answer text cannot be empty",
  "code": "INVALID_ANSWER"
}
```

## Status Codes Summary

| Code | Meaning |
|------|---------|
| 200 | OK - Request successful |
| 201 | Created - Resource created successfully |
| 400 | Bad Request - Invalid request data |
| 403 | Forbidden - User not authorized for this action |
| 404 | Not Found - Resource not found |
| 409 | Conflict - Resource already exists |
| 422 | Unprocessable Entity - Validation failed |
| 500 | Internal Server Error |

## Example Flow

1. User opens Daily Questions
   ```
   GET /couple/{coupleId}/questions
   ```

2. User selects a question
   ```
   GET /question/{questionId}/answers
   ```

3. User submits answer
   ```
   POST /question/{questionId}/answer
   Body: { QuestionId, UserId, Answer }
   ```

4. User wants to edit answer
   ```
   PUT /question/{questionId}/answer/{answerId}
   Body: { QuestionId, UserId, Answer }
   ```

## Notes

- All timestamps should be in ISO 8601 format with UTC timezone
- IDs can be UUIDs or any unique string format
- Consider implementing soft deletes for answers (marking as deleted rather than removing)
- Consider adding a "question category" field for future filtering
- Consider adding pagination for questions list (limit, offset parameters)
