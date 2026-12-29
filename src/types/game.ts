export type Faction = 'PUTIH' | 'HITAM' | 'NETRAL';

export type RuleMode = 'basic' | 'pro';

export type SuspectTag = 'none' | 'safe' | 'sus' | 'evil';

export type DivisionName = 'Audit' | 'Kasir' | 'Pajak' | 'Gudang' | 'HRD' | 'Umum' | 'Sindikat' | 'Eksternal';

export type RoleId =
  | 'auditor_internal'
  | 'kasir_utama'
  | 'staff_pajak'
  | 'kepala_gudang'
  | 'hrd_kepatuhan'
  | 'dalang_fraud'
  | 'orang_dalam'
  | 'karyawan'
  | 'konsultan_eksternal'
  | 'petugas_pajak_independen';

export type VisibleRoleId = RoleId | 'hidden';

export type FraudSchemeId =
  | 'karyawan_hantu'
  | 'vendor_fiktif'
  | 'gali_lubang'
  | 'hapus_aset'
  | 'bon_bodong';

/** Standar Audit SA 700 / SA 705 (dipakai di Mode Pro): WTP -> WDP -> TW -> TMP */
export type AuditOpinion = 'WTP' | 'WDP' | 'TW' | 'TMP';

export type GamePhase = 'LOBBY' | 'NIGHT' | 'MORNING' | 'DAY' | 'VOTE' | 'GAME_OVER';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  shortName: string;
  faction: Faction;
  division: DivisionName;
  divisionTag: 'Auditor' | 'Kasir' | 'Pajak' | 'Gudang' | 'HRD' | null;
  abilityName: string;
  nightPrompt: string;
  summary: string;
  details: string;
  needsNightTarget: boolean;
  choosesFraudScheme?: boolean;
  hasDaySkorsing?: boolean;
  hasNightMutation?: boolean;
}

export interface FraudScheme {
  id: FraudSchemeId;
  name: string;
  englishName: string;
  cashLoss: number; // in Juta Rupiah
  expensePost: string;
  bankAccountDetail: string; // Exclusive morning intel for Kasir in Mode Pro
  divisionChain: [string, string, string];
  headline: string;
  evidenceSnippet: string;
}

export interface LobbyBot {
  id: string;
  name: string;
  initials: string;
  avatarColor: string;
}

export interface Player {
  id: string;
  seat: number; // 1..10
  name: string;
  initials: string;
  avatarColor: string;
  roleId: VisibleRoleId;
  isHuman: boolean;
  peerId?: string;
  isAlive: boolean;
  firedOnDay: number | null;
  votesReceived: number;
  isProtectedTonight?: boolean;
}

export interface NightActionSubmission {
  actorId: string;
  roleId: RoleId;
  targetId?: string;
  fraudSchemeId?: FraudSchemeId;
  mutationGuessRole?: RoleId;
}

export interface MorningMemo {
  day: number;
  scheme: FraudScheme;
  actualLoss: number;
  dualControlHalved?: boolean;
  isEmergencySkim?: boolean;
  divisionChain: [string, string, string];
  simpleSummary?: string;
}

export interface PrivateReport {
  day: number;
  recipientId: string;
  title: string;
  body: string;
  isSuspiciousResult?: boolean;
  isDualControl?: boolean;
  targetId?: string;
  targetName?: string;
}

export type StreamItemKind =
  | 'SYSTEM'
  | 'MEMO'
  | 'PRIVATE_REPORT'
  | 'SKORSING_NOTICE'
  | 'CHAT'
  | 'VOTE_RESULT';

export interface StreamItem {
  id: string;
  day: number;
  phase: GamePhase;
  kind: StreamItemKind;
  senderId?: string;
  senderName?: string;
  senderSeat?: number;
  recipientId?: string;
  title?: string;
  body: string;
  memo?: MorningMemo;
  isUrgent?: boolean;
  isPrivate?: boolean;
  timestamp: string;
}

export interface VoteTally {
  day: number;
  votesByVoter: Record<string, string | 'ABSTAIN'>;
  counts: Record<string, number>;
  abstainCount: number;
  eliminatedPlayerId: string | null;
  isTie: boolean;
  isQuorumFailed?: boolean;
  isBelowMinVotes?: boolean; // Unique top vote, but fewer than MIN_VOTES_TO_FIRE
  opinionDropped: boolean;
  newOpinion: AuditOpinion;
  wrongFiresAfterVote: number;
}

export interface MatchLogEntry {
  day: number;
  phase: string;
  text: string;
}

export interface WinnerInfo {
  faction: Faction | 'SOLO_KONSULTAN' | 'SOLO_PAJAK';
  title: string;
  reason: string;
  winnerPlayerIds: string[];
}

export interface GameState {
  phase: GamePhase;
  ruleMode: RuleMode;
  day: number;
  maxDays: number;
  cash: number;
  opinion: AuditOpinion;
  wrongFires: number;
  maxWrongFires: number;
  players: Player[];
  humanPlayerId: string;
  isMultiplayer?: boolean;
  roomCode?: string;
  hrdSkorsingUsed: boolean;
  suspendedPlayerId: string | null;
  gudangProtectedId: string | null;
  orangDalamMutationUsed: boolean;
  /** Remaining seconds for current timed phase (synced relative to receiver clock, not host clock) */
  phaseRemainingSec?: number | null;
  /** Total duration in seconds of the current timed phase */
  phaseTotalSec?: number | null;
  /** Sequence counter incremented on each host timer reset/sync so clients re-anchor local countdown */
  phaseTimerSeq?: number;
  readyToVoteIds: string[];
  selectedTargetId: string | null;
  selectedFraudSchemeId: FraudSchemeId | null;
  currentMemo: MorningMemo | null;
  privateReports: PrivateReport[];
  stream: StreamItem[];
  matchLog: MatchLogEntry[];
  lastVoteTally: VoteTally | null;
  winner: WinnerInfo | null;
  independentTaxGuessId: string | null;
  orangDalamTargetId: string | null;
  nightActionsHistory: Record<number, NightActionSubmission[]>;
  botSuspicion: Record<string, Record<string, number>>;
}
