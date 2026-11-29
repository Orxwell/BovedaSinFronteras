import type { Money, Currency } from './money.ts';

export type UserId = string;
export type UiLevel = 'simple' | 'compact';
export type WatchdogLevel = 'allow' | 'notice' | 'pause' | 'hold';
export type ReasonId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'T1' | 'T2';
export type ScamType =
  | 'impersonation_official'
  | 'family_emergency'
  | 'investment_promise'
  | 'fake_purchase'
  | 'romance'
  | 'none';
export type PaymentStepId = 'fx' | 'watchdog' | 'aml' | 'debit' | 'credit';
export type BeatId = 'b1-first-send' | 'b3-second-send' | 'b4-scam-attempt' | 'b5-fake-purchase';
export type RiskProfile = 'conservative' | 'moderate' | 'bold';
export type KeyReportStatus = 'none' | 'reported' | 'confirmed';

export type User = {
  id: UserId; name: string; country: 'CL' | 'CO'; timeZone: string; homeCurrency: Currency;
  registered: boolean; level: UiLevel | null; trustedContactId: UserId | null;
  balances: Record<Currency, number>; savingsCop: number;
  device: { isNew: boolean; firstSeenAt: number }; credentialResetAt: number | null;
  riskScores: number[]; savingsGoal: { goalCop: number; months: number } | null;
};
export type Key = {
  key: string; ownerId: UserId | null; holderMasked: string;
  registeredAt: number | null; reportStatus: KeyReportStatus;
};
export type PaymentIntent = { fromUserId: UserId; toKey: string; amount: Money };
export type WatchdogReason = { id: ReasonId; weight: number };
export type WatchdogResult = { level: WatchdogLevel; score: number; reasons: WatchdogReason[] };
export type TraceStep = { step: PaymentStepId; ms: number; status: 'done' | 'waiting' | 'stopped' };

// System One shape (docs.typesafe.ai/api.md), mirrored for fixtures
export type NoulQuestion = { type: 'noul'; instructions: string; criteria?: { true: string; false: string } };
export type ChoiceQuestion = { type: 'choice'; instructions: string; criteria: Record<string, string | null> };
export type ScoreQuestion = { type: 'score'; instructions: string; criteria: string[] };
export type SystemOneRequest = {
  model: string; state: unknown;
  questions: Record<string, NoulQuestion | ChoiceQuestion | ScoreQuestion>;
};
export type NoulAnswer = { type: 'noul'; noul: number };
export type ChoiceAnswer = {
  type: 'choice'; choice: string; confidence: number; probabilities: Record<string, number>;
};
export type ScoreAnswer = {
  type: 'score'; score: number; confidence: number;
  legend: Record<string, string>; probabilities: Record<string, number>;
};
export type SystemOneResponse = {
  model: string; answers: Record<string, NoulAnswer | ChoiceAnswer | ScoreAnswer>;
  usage: { input_tokens: number; output_tokens: number };
};

export type PauseJudgments = { impersonation: number; scamType: ScamType; scamTypeP: number; pressure: number };
export type PauseDecision = 'hold' | 'confirm' | 'buttons';
export type DetectedSignal = { id: string; short: string; label: string; effect: string; negated: boolean };
export type PauseRecord = {
  text: string; request: SystemOneRequest; response: SystemOneResponse | null;
  judgments: PauseJudgments | null; decision: PauseDecision;
  /** What the simulated reading understood, in fixed phrases. */
  signals: DetectedSignal[];
};

export type Payment = {
  id: string; fromUserId: UserId; toKey: string; amount: Money; credited: Money | null;
  status: 'completed' | 'pending-claim' | 'awaiting-confirm' | 'paused' | 'held' | 'cancelled';
  watchdog: WatchdogResult; trace: TraceStep[]; createdAt: number; pause: PauseRecord | null;
  /** Set when the payment is held and never cleared, so cancelling does not lift the hold. */
  heldAt: number | null;
  /** Set when a pause is cancelled without an answer: the key stays locked for the sender. */
  abandonedPauseAt: number | null;
};
/** How far the receiver got: it keeps opening the link and sending the code from repeating. */
export type ClaimStage = 'link-sent' | 'asked-level' | 'code-sent';
export type PendingClaim = {
  id: string; paymentId: string; toKey: string; amount: Money; otp: string; claimed: boolean;
  stage: ClaimStage;
};
export type ScamCase = {
  id: string; userId: UserId; paymentId: string | null; amount: Money | null; toKey: string | null;
  scamType: ScamType; scamTypeP: number; transcript: string; status: 'draft' | 'submitted';
  complaintText: string | null;
};
export type ComplianceHoldRequest = { caseId: string; key: string; status: 'pending-review' };

export type Card =
  | { kind: 'jars'; userId: UserId }
  | { kind: 'whatsapp-link'; claimId: string }
  | { kind: 'sms-code'; code: string }
  | { kind: 'case'; caseId: string }
  | { kind: 'complaint'; caseId: string }
  | { kind: 'savings-plan'; userId: UserId };
export type TextTarget =
  | { type: 'pause-text'; paymentId: string }
  | { type: 'verify-claim'; claimId: string }
  | { type: 'report-text' }
  | { type: 'advisor-answer' };
export type ChatButton = { label: string; action: ActionBody };
export type ChatMessage = {
  id: string; from: 'belo' | 'user' | 'external'; text: string; card: Card | null;
  buttons: ChatButton[]; expectsText: TextTarget | null; answered: boolean; jevLabel: boolean;
};

export type ActionBody =
  | { type: 'reset' }
  | { type: 'beat'; beat: BeatId }
  | { type: 'set-level'; userId: UserId; level: UiLevel }
  | { type: 'send'; fromUserId: UserId; toKey: string; amount: Money }
  | { type: 'confirm-payment'; paymentId: string }
  | { type: 'cancel-payment'; paymentId: string }
  | { type: 'pause-answer'; paymentId: string; answer: 'yes' | 'no' }
  | { type: 'pause-text'; paymentId: string; text: string }
  | { type: 'call-contact'; userId: UserId }
  | { type: 'call-belo'; userId: UserId }
  | { type: 'open-claim'; claimId: string }
  | { type: 'verify-claim'; claimId: string; otp: string }
  | { type: 'keep-in'; userId: UserId; currency: Currency }
  | { type: 'show-jars'; userId: UserId }
  | { type: 'report-start'; userId: UserId }
  | { type: 'report-text'; userId: UserId; text: string }
  | { type: 'report-set-type'; caseId: string; scamType: ScamType }
  | { type: 'report-submit'; caseId: string }
  | { type: 'advisor-start'; userId: UserId }
  | { type: 'advisor-goal'; userId: UserId; goalCop: number; months: number }
  | { type: 'advisor-answer'; userId: UserId; text: string }
  | { type: 'advisor-confirm'; userId: UserId };
export type Action = ActionBody & { id: string; messageId?: string };

export type DemoState = {
  seq: number; now: number;
  users: Record<UserId, User>; keys: Record<string, Key>;
  payments: Payment[]; claims: PendingClaim[]; cases: ScamCase[]; complianceQueue: ComplianceHoldRequest[];
  chats: Record<UserId, ChatMessage[]>; appliedActionIds: string[];
  /** Where each chat stood when the scam moment began; the screen fades what came before. */
  focusFrom: Partial<Record<UserId, number>>;
};

export const ACTION_TYPES = [
  'reset', 'beat', 'set-level', 'send', 'confirm-payment', 'cancel-payment', 'pause-answer',
  'pause-text', 'call-contact', 'call-belo', 'open-claim', 'verify-claim', 'keep-in', 'show-jars',
  'report-start', 'report-text', 'report-set-type', 'report-submit', 'advisor-start',
  'advisor-goal', 'advisor-answer', 'advisor-confirm',
] as const satisfies readonly ActionBody['type'][];
