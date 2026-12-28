import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';

export interface RoomParticipant {
  id: string;
  name: string;
  isHost: boolean;
  joinedAt: string;
}

export interface RoomState {
  code: string;
  participants: RoomParticipant[];
  connected: boolean;
}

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

export class MultiplayerService {
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;

  constructor() {
    if (isMultiplayerConfigured() && SUPABASE_URL && SUPABASE_ANON_KEY) {
      this.client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
  }

  public joinRoom(
    roomCode: string,
    player: RoomParticipant,
    onParticipantsChange: (participants: RoomParticipant[]) => void,
    onBroadcast?: (event: string, payload: Record<string, unknown>) => void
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
      config: { presence: { key: player.id } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<RoomParticipant>();
        const list: RoomParticipant[] = [];
        for (const entries of Object.values(state)) {
          if (entries[0]) list.push(entries[0]);
        }
        onParticipantsChange(list);
      })
      .on('broadcast', { event: 'game_event' }, ({ payload }) => {
        if (onBroadcast && payload) {
          onBroadcast(String(payload.type ?? 'update'), payload as Record<string, unknown>);
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track(player);
        }
      });

    this.channel = channel;
    return { ok: true };
  }

  public async broadcast(type: string, data: Record<string, unknown>) {
    if (!this.channel) return;
    await this.channel.send({
      type: 'broadcast',
      event: 'game_event',
      payload: { type, ...data },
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
