export const bookingKeys = {
  all: ['bookings'] as const,

  mine: (userId: number | null) =>
    [...bookingKeys.all, 'mine', userId] as const,
}
