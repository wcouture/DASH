export interface Question {
  questionId: number;
  text: string;
  date: string;
}

export interface QuestionAnswer {
  answerId: number;
  questionId: number;
  userId: number;
  text: string;
}

export interface QuestionWithAnswers extends Question {
  answers?: QuestionAnswer[];
  currentUserAnswer?: QuestionAnswer;
  partnerAnswer?: QuestionAnswer;
}
