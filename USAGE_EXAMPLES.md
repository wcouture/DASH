# Daily Questions Feature - Usage Examples

This is an earlier design; its API examples are outdated. See [API_CONTRACT.md](API_CONTRACT.md) for the current API.

## User Flow Examples

### Example 1: First-Time User Answering Questions

#### Step 1: User Opens App
- Lands on "Registered Coupled" home view
- Sees "Your Partner" section with both users' names
- Sees new "Daily Questions" button

#### Step 2: User Taps "Daily Questions"
- Navigate to Questions List view
- Sees list of available questions:
  ```
  - "What's one thing you appreciate about your partner?" 
    Status: Unanswered | Partner answered ✓
  
  - "What's your favorite memory together?"
    Status: Unanswered | (no partner answer yet)
  
  - "What do you love most about being a couple?"
    Status: Unanswered | Partner answered ✓
  ```

#### Step 3: User Taps First Question
- Navigates to Question Answer view
- Sees full question: "What's one thing you appreciate about your partner?"
- Sees Partner's Answer section (blurred/hidden):
  ```
  Jane's Answer:
  [This answer is hidden until you answer this question]
  ```
- Sees Your Answer section with text input
- Enters answer: "I love how supportive you are in everything I do"
- Taps "Submit Answer" button

#### Step 4: Answer is Submitted
- Answer sent to backend via POST request
- Partner's answer now visible (unblurred):
  ```
  Jane's Answer:
  Your thoughtfulness and kindness means everything to me
  ```
- "Edit Answer" button appears below user's answer
- User can tap back to return to questions list

### Example 2: User Editing Their Answer

#### Step 1: User Navigates Back to Previous Question
- Returns to Questions List
- Taps same question again
- Question Answer view opens

#### Step 2: User Sees Their Existing Answer
```
Your Answer:
I love how supportive you are in everything I do

[Edit Answer]
```

#### Step 3: User Taps "Edit Answer"
- Text input appears with current answer
- User modifies text to: "I love how supportive you are, even when things get tough"
- Taps "Update Answer" button

#### Step 4: Answer is Updated
- Updated answer sent to backend via PUT request
- Text input disappears
- Shows updated answer:
```
Your Answer:
I love how supportive you are, even when things get tough

[Edit Answer]
```

### Example 3: Multiple Couples' Questions

#### Scenario: Couple has 5 questions available

```
Daily Questions
5 questions available

Question 1: "What's one thing you appreciate?"
  ✓ You answered | Partner answered

Question 2: "Favorite memory together?"
  Unanswered | Partner answered

Question 3: "What do you love most about being a couple?"
  ✓ You answered | Unanswered

Question 4: "What made you fall in love?"
  Unanswered | Unanswered

Question 5: "How do you want to grow together?"
  ✓ You answered | Partner answered
```

#### User Statistics (Implicit)
- User has answered 3 out of 5 questions (60%)
- Partner has answered 3 out of 5 questions (60%)
- 2 questions both have answered and can review together
- 1 question only user answered, waiting for partner
- 1 question only partner answered, user can answer now
- 1 question neither has answered

## Component API Examples

### Using Question List Component

The QuestionListView component is self-contained. It automatically:
1. Fetches the couple's questions
2. Checks which answers exist
3. Displays the appropriate UI
4. Handles loading states

### Using Question Answer Component

The QuestionAnswerView component receives:
```typescript
[question]="selectedQuestion()"      // The question object
[coupleId]="coupleId"               // The couple ID
[partnerName]="partnerName()"       // Partner's display name
```

It then:
1. Fetches existing answers
2. Displays partner's answer (blurred if needed)
3. Shows user's answer or input field
4. Handles submission and updates

## API Response Examples

### GET /couple/{coupleId}/questions

**Request:**
```
GET /couple/couple-123/questions
```

**Response:**
```json
[
  {
    "QuestionId": "q-001",
    "Text": "What's one thing you appreciate about your partner?",
    "CreatedAt": "2024-01-15T10:30:00Z"
  },
  {
    "QuestionId": "q-002",
    "Text": "What's your favorite memory together?",
    "CreatedAt": "2024-01-16T10:30:00Z"
  }
]
```

### GET /question/{questionId}/answers

**Request:**
```
GET /question/q-001/answers
```

**Response:**
```json
[
  {
    "AnswerId": "a-123",
    "QuestionId": "q-001",
    "UserId": "user-001",
    "Answer": "Your kindness and support",
    "AnsweredAt": "2024-01-17T14:30:00Z"
  },
  {
    "AnswerId": "a-124",
    "QuestionId": "q-001",
    "UserId": "user-002",
    "Answer": "Your thoughtfulness and listening",
    "AnsweredAt": "2024-01-17T15:45:00Z"
  }
]
```

### POST /question/{questionId}/answer

**Request:**
```
POST /question/q-001/answer
Content-Type: application/json

{
  "QuestionId": "q-001",
  "UserId": "user-001",
  "Answer": "I appreciate your patience and understanding"
}
```

**Response:**
```json
{
  "AnswerId": "a-125",
  "QuestionId": "q-001",
  "UserId": "user-001",
  "Answer": "I appreciate your patience and understanding",
  "AnsweredAt": "2024-01-18T10:00:00Z"
}
```

### PUT /question/{questionId}/answer/{answerId}

**Request:**
```
PUT /question/q-001/answer/a-125
Content-Type: application/json

{
  "QuestionId": "q-001",
  "UserId": "user-001",
  "Answer": "I appreciate your incredible patience and understanding"
}
```

**Response:**
```json
{
  "AnswerId": "a-125",
  "QuestionId": "q-001",
  "UserId": "user-001",
  "Answer": "I appreciate your incredible patience and understanding",
  "AnsweredAt": "2024-01-18T10:00:00Z"
}
```

## UI State Transitions

### Questions List States

1. **Loading State**
   ```
   "Loading questions..."
   ```

2. **Empty State**
   ```
   "No questions available yet"
   ```

3. **Loaded State**
   ```
   Question cards displayed with status indicators
   ```

### Question Answer States

1. **Loading Answers**
   - Shows question text
   - Loading indicator for answers

2. **User Hasn't Answered**
   ```
   Partner's Answer: [BLURRED]
   Your Answer: [TEXT INPUT] [Submit Answer]
   ```

3. **User Has Answered**
   ```
   Partner's Answer: [VISIBLE TEXT]
   Your Answer: [TEXT DISPLAYED] [Edit Answer]
   ```

4. **User Editing**
   ```
   Partner's Answer: [VISIBLE TEXT]
   Your Answer: [TEXT INPUT] [Update Answer / Cancel]
   ```

## Error Scenarios

### Network Error During Question Load
```
// User sees: "Loading questions..."
// If error occurs, component logs error and shows empty state
// User can try again by navigation/refresh
```

### Empty Answer Submission
```
// User tries to submit empty answer
// Form validation prevents submission
// Visual feedback (button remains enabled but doesn't submit)
```

### Answer Update Failure
```
// User edits answer and taps "Update Answer"
// If network error, error logged to console
// Answer remains in edit mode for retry
```

## Performance Considerations

### Image/Network Optimization
- Questions list uses ScrollView (not VirtualList)
- Suitable for typical couple scenarios (10-100 questions)
- If scale requires, can upgrade to VirtualList

### Caching Strategy
- Component-level caching via signals
- Cache expires on navigation away
- Fresh data loaded when returning to questions

### Rendering Optimization
- Uses Angular signals for minimal re-renders
- Only affected elements update on state changes
- Efficient template conditionals with @if

## Accessibility Examples

### Screen Reader Labels
```
Pressable: "Open daily questions"
Pressable: "Question: What's one thing you appreciate about your partner?"
Button: "Submit Answer"
Input: "Your answer text field"
```

### Keyboard Navigation
- Tab through interactive elements
- Enter/Space to activate buttons
- Arrow keys to scroll lists (native)

### Visual Accessibility
- High contrast text
- Large touch targets (44+ points minimum)
- Clear focus indicators
- Proper hierarchy with text sizes
