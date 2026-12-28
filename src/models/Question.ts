export interface Question {
  QuestionId: string;
  Text: string;
  CreatedAt: string;
}

export interface QuestionAnswer {
  AnswerId: string;
  QuestionId: string;
  UserId: string;
  Answer: string;
  AnsweredAt: string;
}

export interface QuestionWithAnswers extends Question {
  answers?: QuestionAnswer[];
  currentUserAnswer?: QuestionAnswer;
  partnerAnswer?: QuestionAnswer;
}
