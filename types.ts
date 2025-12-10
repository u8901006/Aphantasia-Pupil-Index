export enum AppState {
  INTRO = 'INTRO',
  CALIBRATION = 'CALIBRATION',
  EXPERIMENT = 'EXPERIMENT',
  RESULTS = 'RESULTS'
}

export enum Phase {
  IDLE = 'IDLE',
  BASELINE = 'BASELINE', // 1s
  PERCEPTION = 'PERCEPTION', // 5s
  REST = 'REST', // 8s
  IMAGERY = 'IMAGERY', // 6s
  RATING = 'RATING' // Untimed
}

export enum Condition {
  BRIGHT = 'BRIGHT',
  DARK = 'DARK'
}

export interface PupilDataPoint {
  timestamp: number;
  pupilArea: number; // Estimated pixels
  phase: Phase;
  condition: Condition;
}

export interface TrialResult {
  id: number;
  condition: Condition;
  vividness: number;
  data: PupilDataPoint[];
}

export interface ExperimentConfig {
  threshold: number; // 0-255 grayscale threshold for pupil detection
  totalTrials: number;
}