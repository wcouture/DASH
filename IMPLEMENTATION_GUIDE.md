# DASH App - Daily Questions Feature Implementation Guide

This is an earlier design; its API examples are outdated. See [API_CONTRACT.md](API_CONTRACT.md) for the current API.

## Summary

I've successfully implemented the daily questions feature for the DASH couples app. The implementation allows couples to:

1. ✅ View a list of available daily questions
2. ✅ Tap on a question to open the answer view
3. ✅ Submit or edit answers
4. ✅ See partner's answers (with blur effect until user answers)
5. ✅ Navigate between views with back buttons

## Files Created/Modified

### New Models
- **`src/models/Question.ts`** - Interfaces for Question, QuestionAnswer, and QuestionWithAnswers

### New Components
- **`src/app/question-list.ts`** - Lists all questions available for the couple
- **`src/app/question-answer.ts`** - View for answering individual questions

### Modified Components
- **`src/app/registered-coupled.ts`** - Enhanced with navigation and Daily Questions button

## Component Architecture

### RegisteredCoupledView
The main coupled user view now has three states:
- **home**: Shows partner info and "Daily Questions" button
- **questions**: Displays QuestionListView
- **answer**: Displays QuestionAnswerView for selected question

Navigation is handled via `navigateTo()` method and the `currentView` signal.

### QuestionListView
- Fetches questions from: `GET /couple/{coupleId}/questions`
- Shows answered status and partner answer indicator
- Responsive list with light/dark mode support
- Tracks which questions have partner answers

### QuestionAnswerView
- Displays full question text
- Shows partner's answer (with blur effect until user answers)
- Input field for user answer with validation
- Supports both creating new answers and editing existing ones
- API calls:
  - `GET /question/{questionId}/answers`
  - `POST /question/{questionId}/answer`
  - `PUT /question/{questionId}/answer/{answerId}`

## Key Features

### UI/UX
- Clean, native iOS/Android design
- Light and dark mode support via media queries
- Responsive layout with proper spacing and typography
- Visual indicators for answer status
- Blur effect for unrevealed partner answers

### Functionality
- Real-time answer submission and updates
- Form validation (empty answer prevention)
- Proper error handling and console logging
- Accessibility features (roles, labels, screen reader support)

### State Management
- Uses Angular Signals for reactive state
- Proper signal updates for form inputs
- Loading states for async operations

## Integration Requirements

The implementation requires the following API endpoints to be available:

### 1. Get Questions for Couple
```
GET https://dash.willc-dev.net/couple/{coupleId}/questions
Response: Question[]
```

### 2. Get Answers for a Question
```
GET https://dash.willc-dev.net/question/{questionId}/answers
Response: QuestionAnswer[]
```

### 3. Submit New Answer
```
POST https://dash.willc-dev.net/question/{questionId}/answer
Request Body:
{
  "QuestionId": string,
  "UserId": string,
  "Answer": string
}
Response: QuestionAnswer
```

### 4. Update Existing Answer
```
PUT https://dash.willc-dev.net/question/{questionId}/answer/{answerId}
Request Body:
{
  "QuestionId": string,
  "UserId": string,
  "Answer": string
}
Response: QuestionAnswer
```

## Testing the Implementation

### TypeScript Compilation
```bash
npm run typecheck
# ✅ Passes without errors
```

### Running Tests
```bash
npm test
# Note: Existing test has pre-existing network mock issues, not related to new code
```

### Local Testing
```bash
npm start          # Metro; press i for iOS or a for Android simulator
npm run ios        # Launch iOS simulator
npm run android    # Launch Android emulator
```

## Code Quality

- ✅ Full TypeScript type safety
- ✅ No compilation errors
- ✅ Follows Angular Native conventions
- ✅ Proper component isolation
- ✅ Reusable component design
- ✅ Comprehensive error handling

## User Flow

```
1. User navigates to Registered Coupled view
   ↓
2. Sees "Daily Questions" button
   ↓
3. Taps button → Questions List appears
   ↓
4. Questions displayed with:
   - Question text
   - "✓ You answered" or "Unanswered" status
   - "Partner answered" badge (if applicable)
   ↓
5. Taps on a question → Question Answer view opens
   ↓
6. Sees:
   - Full question text
   - Partner's answer (blurred if user hasn't answered)
   - Text input field for own answer
   ↓
7. User types answer and taps "Submit Answer"
   ↓
8. Answer saved to backend
   ↓
9. Partner's answer now visible (unblurred)
   ↓
10. User can tap "Edit Answer" to modify their response
```

## Notes

- The blur effect for partner's answer is achieved via opacity and disabled text color
- The implementation uses AsyncStorage to persist user/couple IDs
- All API calls are wrapped in Promises for better async handling
- Components are fully self-contained and can be reused

## Next Steps for Verification

1. Run the app on a simulator using `npm run ios` or `npm run android`
2. Navigate to the Daily Questions feature
3. Verify all endpoints return expected data
4. Test answer submission and updates
5. Test with multiple users in the same couple to verify partner answer visibility

## Support for Dark Mode

All components automatically adapt to dark mode via CSS media queries:
- Light backgrounds in light mode
- Dark backgrounds in dark mode
- Proper text color contrast in both modes
