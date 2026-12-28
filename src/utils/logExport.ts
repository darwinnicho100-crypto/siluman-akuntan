import { ROLES } from '../data/roles';
import { GameState } from '../types/game';

export function buildMatchLogText(state: GameState): string {
  const lines: string[] = [];
  lines.push('=================================================');
  lines.push('LOG SIDANG PLAYTEST — SILUMAN AKUNTAN');
  lines.push('=================================================');
  lines.push(`Mode: ${state.expansionEnabled ? `Ekspansi (${state.playerCount} Pemain)` : 'Standar (7 Pemain)'}`);
  lines.push(`Hasil Akhir: ${state.winner?.title ?? 'Belum Selesai'}`);
  if (state.winner?.reason) {
    lines.push(`Alasan: ${state.winner.reason}`);
  }
  lines.push(`Sisa Kas: Rp ${state.cash.toLocaleString('id-ID')} Jt | Opini Akhir: ${state.opinion} | Hari Terakhir: Hari ${state.day}`);
  lines.push('');
  lines.push('--- SUSUNAN KURSI & IDENTITAS ASLI ---');
  for (const p of state.players) {
    const role = ROLES[p.roleId];
    const status = p.isAlive ? 'AKTIF' : `DI-PHK Hari ${p.firedOnDay ?? '-'}`;
    const tag = p.isHuman ? ' (KAMU)' : ' (BOT)';
    lines.push(`Kursi #${p.seat} ${p.name}${tag} — ${role.name} [${role.faction}] | Status: ${status}`);
  }
  lines.push('');
  lines.push('--- KRONOLOGI PERTANDINGAN ---');
  for (const entry of state.matchLog) {
    lines.push(`[Hari ${entry.day} • ${entry.phase}] ${entry.text}`);
  }
  lines.push('=================================================');
  return lines.join('\n');
}
