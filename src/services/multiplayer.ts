import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { GameState, NightActionSubmission, StreamItem } from '../types/game';

export interface RoomParticipant {
  id: string;
  name: string;
  isHost: boolean;
  joinedAt: string;
}

export type MultiplayerEvent =
  | { type: 'MATCH_START'; state: GameState }
  | { type: 'STATE_SYNC'; state: GameState }
  | { type: 'NIGHT_ACTION_SUBMIT'; playerId: string; submission: NightActionSubmission }
  | { type: 'NIGHT_PROGRESS'; submittedCount: number; totalRequired: number }
  | { type: 'CHAT_MSG'; item: StreamItem }
  | { type: 'HRD_SIDAK'; actorId: string; targetId: string }
  | { type: 'READY_VOTE'; playerId: string }
  | { type: 'VOTE_SUBMIT'; playerId: string; vote: string | 'ABSTAIN' }
  | { type: 'VOTE_PROGRESS'; submittedCount: number; totalRequired: number }
  | { type: 'RETURN_TO_LOBBY' };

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
  return `${window.location.origin}/?room=${encodeURIComponent(roomCode.toUpperCase())}`;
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

export function personalizeGameState(canonical: GameState, localPeerId: string): GameState {
  const myPlayer = canonical.players.find((p) => p.peerId === localPeerId);
  return {
    ...canonical,
    humanPlayerId: myPlayer ? myPlayer.id : canonical.humanPlayerId,
    selectedTargetId: null,
    selectedFraudSchemeId: null,
  };
}

export class MultiplayerService {
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private eventHandler: ((event: MultiplayerEvent) => void) | null = null;

  constructor() {
    if (isMultiplayerConfigured() && SUPABASE_URL && SUPABASE_ANON_KEY) {
      this.client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        realtime: {
          params: { eventsPerSecond: 10 },
        },
      });
    }
  }

  public setEventHandler(handler: ((event: MultiplayerEvent) => void) | null) {
    this.eventHandler = handler;
  }

  public joinRoom(
    roomCode: string,
    player: RoomParticipant,
    onParticipantsChange: (participants: RoomParticipant[]) => void,
    onStatusChange?: (status: string) => void
  ): { ok: boolean; error?: string } {
    if (!this.client) {
      return {
        ok: false,
        error:
          'Environment variable VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diisi. Gunakan Mode Solo Playtest vs Smart Bot AI.',
      };
    }

    this.leaveRoom();
    const normalized = roomCode.trim().toUpperCase();
    const channel = this.client.channel(`siluman-akuntan:${normalized}`, {
      config: {
        presence: { key: player.id },
        broadcast: { self: false },
      },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<RoomParticipant>();
        const list: RoomParticipant[] = [];
        for (const entries of Object.values(state)) {
          if (entries[0]) list.push(entries[0]);
        }
        // Sort deterministically: host first, then joinedAt
        list.sort((a, b) => {
          if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
          return a.joinedAt.localeCompare(b.joinedAt);
        });
        onParticipantsChange(list);
      })
      .on('broadcast', { event: 'game_event' }, ({ payload }) => {
        if (this.eventHandler && payload && typeof payload === 'object') {
          this.eventHandler(payload as MultiplayerEvent);
        }
      })
      .subscribe(async (status) => {
        onStatusChange?.(status);
        if (status === 'SUBSCRIBED') {
          await channel.track(player);
        }
      });

    this.channel = channel;
    return { ok: true };
  }

  public async sendEvent(event: MultiplayerEvent) {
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
  }
}

export const multiplayerService = new MultiplayerService();
