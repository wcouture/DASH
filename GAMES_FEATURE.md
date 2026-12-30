# Games Feature Implementation

## Overview
This document describes the client-side implementation of the turn-based games feature for the DASH app. The feature integrates with the DASH-API game endpoints to allow couples to play games together.

## Architecture

### Components

#### 1. **GameListComponent** (`src/app/game-list.ts`)
- Displays a list of available games for the couple
- Shows active game indicators (green badge) if a game is currently in progress
- Handles game registration with the API (idempotent - registers once)
- Navigates to specific game components when selected
- Includes Tic Tac Toe, Battleship, and Draw & Guess

#### 2. **TicTacToeComponent** (`src/app/tictactoe.ts`)
- Implements the classic Tic Tac Toe game logic
- Displays an interactive 3x3 board
- Tracks game state: board positions, current player, winner
- Integrates with GameService to persist state to the API
- Shows active game state if a game is in progress
- Allows resetting for a new game

#### 3. **RegisteredCoupledView** (`src/app/registered-coupled.ts`) - Updated
- Home screen now includes a "Games" button (green) alongside "Daily Questions"
- Navigates to GameListComponent when Games button is pressed

### Models

#### **Game.ts** (`src/models/Game.ts`)
- `Game`: Represents a game type (title, description, identifier)
- `GameRun`: Represents an active game session for a couple
- `TicTacToeState`: Game-specific state structure
  ```typescript
  {
    board: (string | null)[],      // 9-cell board, null = empty
    currentPlayer: 'X' | 'O',       // Current player's turn
    winner: string | null,          // Winner symbol or 'draw'
    gameOverReason: string | null   // Reason game ended
  }
  ```

### Services

#### **GameService** (`src/services/GameService.ts`)
Provides async methods to interact with the DASH-API game endpoints:

- `registerGame(title, description, gameId)` - Register a new game (idempotent)
- `startGame(coupleId, gameId)` - Start a new game run
- `getGameRun(coupleId, gameId)` - Retrieve active game run
- `getGameState(coupleId, gameId)` - Get the JSON game state
- `updateGameState(coupleId, gameId, gameState)` - Update game progress
- `endGame(coupleId, gameId)` - End/delete a game run

The shared polling service refreshes the visible game list and game state about
three times per second, without overlapping refreshes. Question views refresh
every five seconds to limit the number of per-question requests. Each view stops
its polling when destroyed. If registration returns 400 for an existing game,
the client looks up the registered game by identifier.

Battleship and Draw & Guess send the last confirmed state with updates. The API returns 409
if another player changed that state, allowing the client to reconcile instead
of overwriting their move. Games share their stored data between both players;
the hidden word and fleets are concealed in the interface, not secured secrets.

## API Integration

The feature integrates with these DASH-API endpoints:

```
POST   /game/register              - Register a game type
GET    /game/find/{gameIdentifier}  - Find a registered game type
POST   /game/start                 - Start a new game run
GET    /game/{coupleId}/{gameId}   - Get active game run
GET    /game/{coupleId}/{gameId}/state    - Get game state JSON
PUT    /game/{coupleId}/{gameId}/state    - Update game state
DELETE /game/{coupleId}/{gameId}   - End a game run
```

Base URL: `https://dash.willc-dev.net`

## User Flow

1. User taps "Games" button on home screen
2. GameListComponent displays available games
3. If couple has an active game, it shows a green indicator
4. User taps a game to play:
   - If new game: API creates a GameRun and initializes state
   - If active game: API retrieves current state from database
5. User plays the game:
   - Each move is saved to the API via `updateGameState`
   - Game logic determines turns, winner, board state
6. After game ends:
   - User can start a new round or game
   - User can return to games list

## Tic Tac Toe Game Logic

- **Players**: X and O (assigned by couple order: `user1Id` is X, `user2Id` is O, based on the user's ID in the couple model, not user ID parity)
- **Board**: 3x3 grid with cells indexed 0-8
- **Turn**: Alternates between players after valid moves
- **Win Conditions**: Three in a row (horizontal, vertical, diagonal)
- **Draw**: Board full with no winner
- **State Persistence**: After each move, state is saved to API

## Battleship

Player 1 previews and can shuffle a randomly placed fleet before locking it in.
Player 2 then sets up their fleet; locking it starts the battle with Player 1
firing first. During battle and board review, the larger attack grid sits above a compact
read-only view of your fleet so both can fit on a phone screen. Both boards mark every
square of a sunk ship with a star and play an explosion cue when a ship sinks during
the match. The cue respects the phone's silent mode. After the battle,
**Review board** reveals the enemy fleet, including ship squares you never fired at.
The winner can start a rematch.

## Draw & Guess

The drawing player reveals a prompt and paints on a 16 × 16 canvas (active
12 × 12 rounds keep their existing artwork and size). Tap cells or enable Draw
mode to drag, and switch back to Scroll to move the page. Open More colors for
the full 28-color palette. Both players see the result when the word is guessed;
the guesser can start the next round with roles swapped.

## Testing

Tests are located in `src/app/game-list.test.ts` and verify:
- GameListComponent renders correctly
- Games list displays expected games
- Service integration works properly

Run tests with:
```bash
npm test
```

## Future Extensibility

The architecture supports adding new games by:

1. Creating a new game component (e.g., `memory-match.ts`)
2. Adding it to GameListComponent's games array
3. Implementing the same game state pattern (JSON serialization)
4. Registering via GameService.registerGame()

Each game is independent and can have its own state structure stored as JSON in the GameRun's `gameState` field.

## Styling

- Uses consistent design with daily questions feature
- Dark mode support via CSS media queries
- Native iOS/Android components (pressable, text, view, scroll-view)
- Accessible with proper role and label attributes

## State Management

Game state is managed through Angular signals:
- `gameState` - Current board and game info
- `userSymbol` - Which player (X or O) the user controls
- `currentView` - Navigation state (list vs. playing)

No external state management needed; API serves as single source of truth for persistence.
