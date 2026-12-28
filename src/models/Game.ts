export interface Game {
  gameId: number;
  title: string;
  description: string;
  gameIdentifier: string;
}

export interface GameRun {
  gameRunId: number;
  gameId: number;
  coupleId: number;
  isActive: boolean;
  gameState: string;
}

export interface TicTacToeState {
  board: (string | null)[];
  currentPlayer: 'X' | 'O';
  winner: string | null;
  gameOverReason: string | null;
}
