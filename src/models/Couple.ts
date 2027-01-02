export interface Couple {
  coupleId: number;
  user1Id: number;
  user2Id: number;
  createdDate: string | null;
  anniversaryDate: string | null;
}

export type CoupleAnniversary = Pick<Couple, 'anniversaryDate'>;