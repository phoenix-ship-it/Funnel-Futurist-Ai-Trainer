export enum RoleType {
  SETTER = 'Setter',
  CLOSER = 'Closer'
}

export enum FocusArea {
  DISCOVERY = 'Discovery only',
  PITCH = 'Pitch only',
  OBJECTIONS = 'Objections only',
  FULL_CALL = 'Full call'
}

export enum ProspectSource {
  GENERATE = 'Generate a prospect',
  CUSTOM = 'Use your own prospect details'
}

export interface AppConfig {
  role: RoleType;
  focus: FocusArea;
  market: string;
  offerDetails: string;
  pitch: string;
  prospectSource: ProspectSource;
  // Generated Prospect Params
  prospectType?: string;
  awarenessLevel?: string;
  temperament?: string;
  complexity?: string;
  primaryConstraint?: string;
  // Custom Prospect Params
  customProspectDetails?: string;
}

export interface ProspectCard {
  name: string;
  title: string;
  context: string;
  personality: string;
  objections: string[];
  goal: string;
  pain: string;
}

export interface Scorecard {
  rapport: number;
  framing: number;
  discovery: number;
  precision: number;
  valueArticulation: number;
  objectionHandling: number;
  confidence: number;
  nextStep: number;
}

export interface EvaluationResult {
  outcome: string; // Booked/Closed or Not
  reason: string;
  scorecard: Scorecard;
  topFixes: string[];
  drills: {
    discovery: string;
    pitch: string;
    objections: string;
  };
}

export interface TranscriptItem {
  role: 'user' | 'ai';
  text: string;
}
