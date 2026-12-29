import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { BOT_PROFILES } from '../data/botNames';
import { PLAYER_COUNT, ROLES } from '../data/roles';
import { GameState, LobbyBot, NightActionSubmission, StreamItem } from '../types/game';
import {
  decryptJson,
  deriveSharedAesKey,
  EcdhIdentity,
  encryptJson,
  generateEcdhKeyPair,
} from './crypto';

export const MAX_ROOM_PLAYERS = PLAYER_COUNT;

export interface RoomParticipant {
  id: string;
  name: string;
  isHost: boolean;
  joinedAt: string;
  pubKeyJwk?: JsonWebKey;
}

/** Pure helpers for host-managed Lobby Bot roster (10 fixed seats) */
export function addLobbyBot(currentBots: LobbyBot[], humanCount: number): LobbyBot[] {
  if (humanCount + currentBots.length >= MAX_ROOM_PLAYERS) return currentBots;
  const usedNames = new Set(currentBots.map((b) => b.name.replace(' (Bot)', '')));
  const nextProfile =
    BOT_PROFILES.find((p) => !usedNames.has(p.name)) ??
    BOT_PROFILES[currentBots.length % BOT_PROFILES.length];
  const nextId = `lobby-bot-${Date.now()}-${currentBots.length + 1}-${Math.floor(Math.random() * 1000)}`;
  return [
    ...currentBots,
    {
      id: nextId,
      name: nextProfile.name,
      initials: nextProfile.initials,
      avatarColor: nextProfile.avatarColor,
    },
  ];
}

export function removeLobbyBot(currentBots: LobbyBot[], botId: string): LobbyBot[] {
  return currentBots.filter((b) => b.id !== botId);
}

export function fillLobbyBots(currentBots: LobbyBot[], humanCount: number): LobbyBot[] {
  let result = [...currentBots];
  while (humanCount + result.length < MAX_ROOM_PLAYERS) {
    const next = addLobbyBot(result, humanCount);
    if (next.length === result.length) break;
    result = next;
  }
  return result;
}

/** When a real human joins a room filled with bots, trim bots so total stays <= 10 */
export function reconcileLobbyBotsForHumans(
  currentBots: LobbyBot[],
  humanCount: number
): LobbyBot[] {
  const maxBots = Math.max(0, MAX_ROOM_PLAYERS - humanCount);
  if (currentBots.length <= maxBots) return currentBots;
  return currentBots.slice(0, maxBots);
}

/** Private events sent inside per-recipient AES-GCM encrypted envelopes */
export type PrivateMultiplayerEvent =
  | { type: 'MATCH_START'; state: GameState }
  | { type: 'STATE_SYNC'; state: GameState }
  | { type: 'NIGHT_ACTION_SUBMIT'; submission: NightActionSubmission }
  | { type: 'HRD_SKORSING'; targetId: string }
  | { type: 'READY_VOTE' }
  | { type: 'VOTE_SUBMIT'; vote: string | 'ABSTAIN' }
  | { type: 'CHAT_SUBMIT'; text: string };

/** Authenticated private event delivered to app handler with verified sender peerId */
export type AuthenticatedPrivateEvent = PrivateMultiplayerEvent & {
  authenticatedFromPeerId: string;
};

/** Non-secret public room coordination events */
export type PublicMultiplayerEvent =
  | { type: 'LOBBY_BOTS_SYNC'; bots: LobbyBot[]; hostPeerId: string }
  | { type: 'NIGHT_PROGRESS'; submittedCount: number; totalRequired: number }
  | { type: 'VOTE_PROGRESS'; submittedCount: number; totalRequired: number }
  | { type: 'CHAT_MSG'; item: StreamItem }
  | { type: 'RETURN_TO_LOBBY' }
  | { type: 'SYNC_REQUEST'; fromPeerId: string }
  | { type: 'ROOM_FULL'; toPeerId: string };

/** Wire format on Supabase Realtime broadcast */
type WireBroadcastEvent =
  | PublicMultiplayerEvent
  | {
      type: 'ENCRYPTED_ENVELOPE';
      toPeerId: string;
      fromPeerId: string;
      iv: string;
      ciphertext: string;
    };

export type IncomingMultiplayerEvent = PublicMultiplayerEvent | AuthenticatedPrivateEvent;

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export function isMultiplayerConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function getInviteLink(roomCode: string): string {
  if (typeof window === 'undefined') return `?room=${roomCode}`;
  return `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(
    roomCode.toUpperCase()
  )}`;
}

export function parseRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room');
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleaned.length >= 4 ? cleaned.slice(0, 6) : null;
}

export function getOrCreatePeerId(): string {
  if (typeof window === 'undefined') return `peer-${Date.now()}`;
  const key = 'siluman_akuntan_peer_id';
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;
  const fresh = `peer-${crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now()}`;
  window.sessionStorage.setItem(key, fresh);
  return fresh;
}

/**
 * Produce a recipient-specific sanitized GameState.
 * Never leaks hidden roles, private reports, Gudang protection, failed Surat Mutasi Palsu,
 * Orang Dalam mark, or Pemeriksa Pajak guess.
 */
export function sanitizeStateForRecipient(
  canonical: GameState,
  recipientPeerId: string
): GameState | null {
  const me = canonical.players.find((p) => p.peerId === recipientPeerId);
  if (!me || me.roleId === 'hidden') return null;

  if (canonical.phase === 'GAME_OVER') {
    return {
      ...canonical,
      humanPlayerId: me.id,
      selectedTargetId: null,
      selectedFraudSchemeId: null,
      players: canonical.players.map((p) => ({
        ...p,
        isProtectedTonight: undefined,
      })),
      privateReports: canonical.privateReports.filter((r) => r.recipientId === me.id),
      stream: canonical.stream.filter(
        (item) => !item.isPrivate || item.recipientId === me.id
      ),
      nightActionsHistory: {},
      botSuspicion: {},
    };
  }

  const myRole = ROLES[me.roleId];
  const myFaction = myRole.faction;

  const sanitizedPlayers = canonical.players.map((p) => {
    const isMe = p.id === me.id;
    const isTeammateKoruptor =
      myFaction === 'HITAM' &&
      p.roleId !== 'hidden' &&
      ROLES[p.roleId].faction === 'HITAM';
    const canSeeRole = isMe || !p.isAlive || isTeammateKoruptor;

    return {
      ...p,
      roleId: canSeeRole ? p.roleId : ('hidden' as const),
      isProtectedTonight: undefined,
    };
  });

  return {
    ...canonical,
    humanPlayerId: me.id,
    selectedTargetId: null,
    selectedFraudSchemeId: null,
    players: sanitizedPlayers,
    privateReports: canonical.privateReports.filter((r) => r.recipientId === me.id),
    stream: canonical.stream.filter(
      (item) => !item.isPrivate || item.recipientId === me.id
    ),
    matchLog: [],
    nightActionsHistory: {},
    botSuspicion: {},
    gudangProtectedId: me.roleId === 'kepala_gudang' ? canonical.gudangProtectedId : null,
    orangDalamTargetId: me.roleId === 'orang_dalam' ? canonical.orangDalamTargetId : null,
    orangDalamMutationUsed:
      me.roleId === 'orang_dalam' ? canonical.orangDalamMutationUsed : false,
    independentTaxGuessId:
      me.roleId === 'petugas_pajak_independen' ? canonical.independentTaxGuessId : null,
  };
}

export function personalizeGameState(
  state: GameState,
  localPeerId: string
): GameState | null {
  const myPlayer = state.players.find((p) => p.peerId === localPeerId);
  if (!myPlayer) return null;
  return {
    ...state,
    humanPlayerId: myPlayer.id,
    selectedTargetId: null,
    selectedFraudSchemeId: null,
  };
}

export class MultiplayerService {
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private eventHandler: ((event: IncomingMultiplayerEvent) => void) | null = null;
  private localPeerId: string | null = null;
  private identity: EcdhIdentity | null = null;
  private peerPubKeys = new Map<string, JsonWebKey>();
  private sharedKeyCache = new Map<string, { jwkStr: string; key: CryptoKey }>();

  constructor() {
    if (isMultiplayerConfigured() && SUPABASE_URL && SUPABASE_ANON_KEY) {
      this.client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        realtime: {
          params: { eventsPerSecond: 10 },
        },
      });
    }
  }

  public setEventHandler(handler: ((event: IncomingMultiplayerEvent) => void) | null) {
    this.eventHandler = handler;
  }

  public hasPeerKey(peerId: string): boolean {
    return this.peerPubKeys.has(peerId);
  }

  private async getOrDeriveSharedKey(remotePeerId: string): Promise<CryptoKey | null> {
    if (!this.identity) return null;
    const jwk = this.peerPubKeys.get(remotePeerId);
    if (!jwk) return null;
    const jwkStr = JSON.stringify(jwk);
    const cached = this.sharedKeyCache.get(remotePeerId);
    if (cached && cached.jwkStr === jwkStr) return cached.key;
    try {
      const key = await deriveSharedAesKey(this.identity.privateKey, jwk);
      this.sharedKeyCache.set(remotePeerId, { jwkStr, key });
      return key;
    } catch {
      return null;
    }
  }

  public joinRoom(
    roomCode: string,
    player: RoomParticipant,
    onParticipantsChange: (list: RoomParticipant[]) => void,
    onStatusChange?: (status: string) => void,
    onRoomFull?: () => void
  ): { ok: boolean; error?: string } {
    if (!this.client) {
      return {
        ok: false,
        error:
          'Environment variable VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diisi. Gunakan Mode Solo Playtest vs Smart Bot AI.',
      };
    }

    this.leaveRoom();
    this.localPeerId = player.id;
    const normalized = roomCode.trim().toUpperCase();
    const channel = this.client.channel(`siluman-akuntan:${normalized}`, {
      config: {
        presence: { key: player.id },
        broadcast: { self: false },
      },
    });

    const identityPromise = generateEcdhKeyPair().then((id) => {
      this.identity = id;
      return id;
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<RoomParticipant>();
        const list: RoomParticipant[] = [];
        for (const entries of Object.values(state)) {
          if (entries[0]) list.push(entries[0]);
        }
        list.sort((a, b) => {
          if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
          return a.joinedAt.localeCompare(b.joinedAt);
        });

        const myIdx = list.findIndex((p) => p.id === player.id);
        if (!player.isHost && myIdx >= MAX_ROOM_PLAYERS) {
          this.leaveRoom();
          onRoomFull?.();
          return;
        }

        for (const p of list) {
          if (p.pubKeyJwk) {
            this.peerPubKeys.set(p.id, p.pubKeyJwk);
          }
        }

        onParticipantsChange(list.slice(0, MAX_ROOM_PLAYERS));
      })
      .on('broadcast', { event: 'game_event' }, async ({ payload }) => {
        if (!this.eventHandler || !payload || typeof payload !== 'object') return;
        const wire = payload as WireBroadcastEvent;

        if (wire.type === 'ENCRYPTED_ENVELOPE') {
          if (wire.toPeerId !== this.localPeerId) return;
          const aesKey = await this.getOrDeriveSharedKey(wire.fromPeerId);
          if (!aesKey) return;
          try {
            const decrypted = await decryptJson<PrivateMultiplayerEvent>(aesKey, {
              iv: wire.iv,
              ciphertext: wire.ciphertext,
            });
            this.eventHandler({
              ...decrypted,
              authenticatedFromPeerId: wire.fromPeerId,
            });
          } catch {
            // Invalid tag / tampered / wrong key -> drop silently
          }
          return;
        }

        if (wire.type === 'ROOM_FULL') {
          if (wire.toPeerId === this.localPeerId) {
            this.leaveRoom();
            onRoomFull?.();
          }
          return;
        }

        this.eventHandler(wire);
      })
      .subscribe(async (status) => {
        onStatusChange?.(status);
        if (status === 'SUBSCRIBED') {
          const id = await identityPromise;
          if (this.channel !== channel) return;
          await channel.track({
            ...player,
            pubKeyJwk: id.publicKeyJwk,
          });
        }
      });

    this.channel = channel;
    return { ok: true };
  }

  public async sendEncryptedTo(
    toPeerId: string,
    event: PrivateMultiplayerEvent
  ): Promise<boolean> {
    if (!this.channel || !this.localPeerId) return false;
    const aesKey = await this.getOrDeriveSharedKey(toPeerId);
    if (!aesKey) return false;
    const encrypted = await encryptJson(aesKey, event);
    const wire: WireBroadcastEvent = {
      type: 'ENCRYPTED_ENVELOPE',
      toPeerId,
      fromPeerId: this.localPeerId,
      iv: encrypted.iv,
      ciphertext: encrypted.ciphertext,
    };
    await this.channel.send({
      type: 'broadcast',
      event: 'game_event',
      payload: wire,
    });
    return true;
  }

  public async sendPublicEvent(event: PublicMultiplayerEvent): Promise<void> {
    if (!this.channel) return;
    await this.channel.send({
      type: 'broadcast',
      event: 'game_event',
      payload: event,
    });
  }

  public leaveRoom() {
    if (this.channel && this.client) {
      this.client.removeChannel(this.channel);
      this.channel = null;
    }
    this.identity = null;
    this.localPeerId = null;
    this.peerPubKeys.clear();
    this.sharedKeyCache.clear();
  }
}

export const multiplayerService = new MultiplayerService();
