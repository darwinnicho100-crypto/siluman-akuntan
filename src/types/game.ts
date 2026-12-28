export type Faction = 'PUTIH' | 'HITAM' | 'NETRAL';

export type DivisionName = 'Audit' | 'Kasir' | 'Pajak' | 'Gudang' | 'HRD' | 'Sindikat' | 'Eksternal';

export type RoleId =
  | 'auditor_internal'
  | 'kasir_utama'
  | 'staff_pajak'
  | 'kepala_gudang'
  | 'hrd_kepatuhan'
  | 'dalang_fraud'
  | 'pemalsu_ttd'
  | 'makelar_faktur'
  | 'konsultan_eksternal'
  | 'petugas_pajak_independen';

export type FraudSchemeId =
  | 'karyawan_hantu'
  | 'vendor_fiktif'
  | 'gali_lubang'
  | 'hapus_aset'
  | 'bon_bodong';

export type AuditOpinion = 'WTP' | 'WDP' | 'WDP-' | 'PAILIT';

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
  isExpansion?: boolean;
  needsNightTarget: boolean;
  choosesFraudScheme?: boolean;
  hasDaySidak?: boolean;
}

export interface FraudScheme {
  id: FraudSchemeId;
  name: string;
  englishName: string;
  cashLoss: number; // in Juta Rupiah
  expensePost: string;
  divisionChain: [string, string, string];
  headline: string;
  evidenceSnippet: string;
}

export interface Player {
  id: string;
  seat: number; // 1..10
  name: string;
  initials: string;
  avatarColor: string;
  roleId: RoleId;
  isHuman: boolean;
  peerId?: string; // Unique multiplayer session ID for human players
  isAlive: boolean;
  firedOnDay: number | null;
  votesReceived: number;
  isFramedTonight?: boolean;
  isProtectedTonight?: boolean;
  isCensoredToday?: boolean;
}

export interface NightActionSubmission {
  actorId: string;
  roleId: RoleId;
  targetId?: string;
  fraudSchemeId?: FraudSchemeId;
}

export interface MorningMemo {
  day: number;
  scheme: FraudScheme;
  actualLoss: number;
  wasBlockedByCutoff: boolean;
  cutoffSavedNote?: string;
  divisionChain: [string, string, string];
}

export interface PrivateReport {
  day: number;
  recipientId: string;
  title: string;
  body: string;
  isSuspiciousResult?: boolean;
  isCensored?: boolean;
  targetName?: string;
}

export type StreamItemKind =
  | 'SYSTEM'
  | 'MEMO'
  | 'PRIVATE_REPORT'
  | 'SIDAK_REVEAL'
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
  recipientId?: string; // When set, only visible to this playerId
  title?: string;
  body: string;
  memo?: MorningMemo;
  isUrgent?: boolean;
  isPrivate?: boolean;
  timestamp: string;
}

export interface VoteTally {
  day: number;
  votesByVoter: Record<string, string | 'ABSTAIN'>; // voterId -> targetId | 'ABSTAIN'
  counts: Record<string, number>;
  abstainCount: number;
  eliminatedPlayerId: string | null;
  isTie: boolean;
  opinionDropped: boolean;
  newOpinion: AuditOpinion;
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
  day: number; // 1..4
  maxDays: number;
  cash: number; // starts 1000 (Rp 1.000 Jt)
  opinion: AuditOpinion;
  expansionEnabled: boolean;
  playerCount: number;
  players: Player[];
  humanPlayerId: string; // Local viewer's player ID
  isMultiplayer?: boolean;
  roomCode?: string;
  hrdSidakUsed: boolean;
  dayCountdownEndAt?: number | null;
  selectedTargetId: string | null;
  selectedFraudSchemeId: FraudSchemeId | null;
  currentMemo: MorningMemo | null;
  privateReports: PrivateReport[];
  stream: StreamItem[];
  matchLog: MatchLogEntry[];
  lastVoteTally: VoteTally | null;
  winner: WinnerInfo | null;
  independentTaxGuessId: string | null;
  nightActionsHistory: Record<number, NightActionSubmission[]>;
  botSuspicion: Record<string, Record<string, number>>; // botId -> targetId -> suspicion score
}
