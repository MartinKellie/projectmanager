export const DIAGNOSTICS_THRESHOLDS = {
  correctness: {
    lowScore: 3,
    averageScore: 4,
  },
  quality: {
    fallbackTaskRatio: 0.5,
    vagueVerbRatio: 0.4,
    lexicalOverlapRatio: 0.25,
  },
} as const
