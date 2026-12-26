export interface HptuPredictorInput {
  mst1: number;
  mst1Max: number;
  mst2: number;
  mst2Max: number;
  assignmentMarks: number;
  assignmentMax: number;
  attendanceMarks: number;
  attendanceMax: number;
  internalWeightMax: number; // default 40
  externalMax: number;       // default 60
}

export interface HptuPredictionResult {
  internalScore: number;
  internalMax: number;
  neededForPass40: number;
  neededForFirstDiv60: number;
  neededForDistinction75: number;
  passAchievable: boolean;
  firstDivAchievable: boolean;
  isAdvisory: true;
  summaryNote: string;
}

/**
 * Advisory HPTU Internal Marks Calculator & Final Exam Score Estimator.
 */
export function calculateHptuPrediction(input: HptuPredictorInput): HptuPredictionResult {
  const rawEarned = input.mst1 + input.mst2 + input.assignmentMarks + input.attendanceMarks;
  const rawMax = Math.max(1, input.mst1Max + input.mst2Max + input.assignmentMax + input.attendanceMax);

  const scaledInternal = Math.round(((rawEarned / rawMax) * input.internalWeightMax) * 10) / 10;
  const totalMax = input.internalWeightMax + input.externalMax;

  const minExternalPass = Math.ceil(input.externalMax * 0.4); // 40% external requirement
  const neededForPass40 = Math.max(minExternalPass, Math.ceil(totalMax * 0.4 - scaledInternal));
  const neededForFirstDiv60 = Math.max(minExternalPass, Math.ceil(totalMax * 0.6 - scaledInternal));
  const neededForDistinction75 = Math.max(minExternalPass, Math.ceil(totalMax * 0.75 - scaledInternal));

  return {
    internalScore: scaledInternal,
    internalMax: input.internalWeightMax,
    neededForPass40,
    neededForFirstDiv60,
    neededForDistinction75,
    passAchievable: neededForPass40 <= input.externalMax,
    firstDivAchievable: neededForFirstDiv60 <= input.externalMax,
    isAdvisory: true,
    summaryNote:
      neededForFirstDiv60 <= input.externalMax
        ? `Advisory estimate: Score at least ${neededForFirstDiv60}/${input.externalMax} in the end-semester exam for First Division (60%).`
        : `Advisory estimate: Focus on clearing the ${neededForPass40}/${input.externalMax} passing target.`,
  };
}
