import { ROLES } from '../data/roles';
import { GameState } from '../types/game';

export function buildMatchLogText(state: GameState): string {
  const lines: string[] = [];
  lines.push('=================================================');
  lines.push('CATATAN PERTANDINGAN — SILUMAN AKUNTAN');
  lines.push('=================================================');
  lines.push(
    `Aturan: ${state.ruleMode === 'pro' ? 'Mode Pro' : 'Mode Dasar'} | ${
      state.expansionEnabled ? `Ekspansi (${state.playerCount} Pemain)` : 'Standar (7 Pemain)'
    }`
  );
  lines.push(`Hasil Akhir: ${state.winner?.title ?? 'Belum Selesai'}`);
  if (state.winner?.reason) {
    lines.push(`Alasan: ${state.winner.reason}`);
  }
  lines.push(
    state.ruleMode === 'pro'
      ? `Sisa Kas: Rp ${state.cash.toLocaleString('id-ID')} Jt | Opini Akhir: ${state.opinion} | Hari ke-${state.day}`
      : `Sisa Kas: Rp ${state.cash.toLocaleString('id-ID')} Jt | Salah Pecat: ${state.wrongFires}/${state.maxWrongFires} | Hari ke-${state.day}`
  );
  lines.push('');
  lines.push('--- DAFTAR PEMAIN & PERAN ---');
  for (const p of state.players) {
    const roleName = p.roleId === 'hidden' ? 'Tersembunyi' : `${ROLES[p.roleId].name} [${ROLES[p.roleId].faction}]`;
    const status = p.isAlive ? 'AKTIF' : `DIPECAT Hari ${p.firedOnDay ?? '-'}`;
    const tag = p.id === state.humanPlayerId ? ' (KAMU)' : p.isHuman ? ' (PEMAIN)' : ' (BOT)';
    lines.push(`#${p.seat} ${p.name}${tag} — ${roleName} | Status: ${status}`);
  }
  lines.push('');
  lines.push('--- KRONOLOGI ---');
  for (const entry of state.matchLog) {
    lines.push(`[Hari ${entry.day} • ${entry.phase}] ${entry.text}`);
  }
  lines.push('=================================================');
  return lines.join('\n');
}
