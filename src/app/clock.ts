/** The only place that reads the system time, so tests can swap it. */
export const now = (): Date => new Date();
