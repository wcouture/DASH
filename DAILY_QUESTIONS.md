# Daily Questions Feature Implementation

This is an earlier design; its API examples are outdated. See [API_CONTRACT.md](API_CONTRACT.md) for the current API.

This document describes the implementation of the daily questions feature for the DASH couples app.

## Overview

The daily questions feature allows couples to answer questions together, with the ability to:
- View a list of daily questions available for the couple
- Tap on a question to open the answer view
- Submit or edit answers to questions
- See partner's answers (blurred until the user answers)

## Components Created

### 1. Question Model (`src/models/Question.ts`)

Defines the data structures for questions and answers:

```typescript
interface Question {
  QuestionId: string;
  Text: string;
  CreatedAt: string;
}

interface QuestionAnswer {
  AnswerId: string;
  QuestionId: string;
  UserId: string;
  Answer: string;
  AnsweredAt: string;
}

interface QuestionWithAnswers extends Question {
  answers?: QuestionAnswer[];
  currentUserAnswer?: QuestionAnswer;
  partnerAnswer?: QuestionAnswer;
}
```

### 2. Question List Component (`src/app/question-list.ts`)

Displays a scrollable list of questions available for the couple. Features:
- Fetches questions from the API endpoint: `GET /couple/{coupleId}/questions`
- Shows answered/unanswered status for each question
- Indicates if the partner has answered
- Responsive design with light/dark mode support

**Key Features:**
- Lists all available questions for the couple
- Shows visual indicators for:
  - Whether the current user has answered (checkmark)
  - Whether the partner has answered (green badge)
- Clean card-based UI

### 3. Question Answer View (`src/app/question-answer.ts`)

Detailed view for answering a specific question. Features:
- Displays the full question text
- Shows the partner's answer (blurred if user hasn't answered yet)
- Text input for user to submit/edit their answer
- API endpoints used:
  - `GET /question/{questionId}/answers` - Fetch answers for a question
  - `POST /question/{questionId}/answer` - Submit new answer
  - `PUT /question/{questionId}/answer/{answerId}` - Update existing answer

**Key Features:**
- Displays partner's answer with a visual blur effect when user hasn't answered
- Full answer text shown after user answers
- Edit functionality to update existing answers
- Clean form with proper validation

### 4. Updated Registered Coupled View (`src/app/registered-coupled.ts`)

Enhanced the main coupled view with navigation to the questions feature:
- Home view shows "Daily Questions" button
- Navigation between three views: home, questions list, answer view
- Back button navigation between screens
- Maintains existing partner info display

## Navigation Flow

```
Registered Coupled Home
  ↓ (tap "Daily Questions" button)
Questions List View
  ↓ (tap question card)
Question Answer View
  ↓ (tap back button)
Questions List View or Home
```

## API Endpoints Expected

The implementation expects the following API endpoints:

1. **Get Questions for Couple**
   ```
   GET /couple/{coupleId}/questions
   Response: Question[]
   ```

2. **Get Answers for Question**
   ```
   GET /question/{questionId}/answers
   Response: QuestionAnswer[]
   ```

3. **Submit Answer**
   ```
   POST /question/{questionId}/answer
   Body: { QuestionId, UserId, Answer }
   Response: QuestionAnswer
   ```

4. **Update Answer**
   ```
   PUT /question/{questionId}/answer/{answerId}
   Body: { QuestionId, UserId, Answer }
   Response: QuestionAnswer
   ```

## Styling

All components use React Native style objects with support for:
- Light and dark mode via `@media (prefers-color-scheme: dark)`
- Flexbox layout
- Custom border radius and padding
- Tailwind-compatible color scheme

## Accessibility Features

- Proper `accessibilityRole` and `accessibilityLabel` attributes
- Screen reader support for buttons and interactive elements
- Clear visual hierarchy

## State Management

Uses Angular signals for reactive state:
- Component-level signals for UI state
- Proper signal updates for form inputs
- Loading states for async operations

## Error Handling

- Try-catch blocks for API calls
- Console logging for debugging
- Graceful degradation when data is unavailable
- Empty states when no questions are available

## Future Enhancements

Possible improvements:
1. Add question categories/tags
2. Implement answer history/timestamps
3. Add ability to mark questions as favorites
4. Implement answer notifications
5. Add statistics on answer completion
6. Support for follow-up questions/threads
