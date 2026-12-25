interface CatatanBerpenulis {
  authorUserId?: string | null;
}

export const ditulisOleh = (catatan: CatatanBerpenulis, userId: string | null | undefined): boolean =>
  !!userId && catatan.authorUserId === userId;
