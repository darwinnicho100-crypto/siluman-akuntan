import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Users,
  Bot,
  Volume2,
  VolumeX,
  Wrench,
  WifiOff,
  Copy,
  Check,
} from 'lucide-react';
import { getActiveRoleIds, ROLES } from '../data/roles';
import {
  generateRoomCode,
  isMultiplayerConfigured,
  multiplayerService,
  RoomParticipant,
} from '../services/multiplayer';
import { RoleId } from '../types/game';
import { soundEngine } from '../utils/sound';
import { RouletteWheel } from './RouletteWheel';

interface LobbyScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onOpenGlossary: () => void;
  onStartMatch: (opts: {
    humanName: string;
    humanRoleId: RoleId;
    expansionEnabled: boolean;
    playerCount: number;
  }) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  muted,
  onToggleMute,
  onOpenGlossary,
  onStartMatch,
}) => {
  const [mode, setMode] = useState<'solo' | 'multiplayer'>('solo');
  const [playerName, setPlayerName] = useState('Darwin');
  const [expansionEnabled, setExpansionEnabled] = useState(false);
  const [playerCount, setPlayerCount] = useState(7);
  const [lockedRoleId, setLockedRoleId] = useState<RoleId | null>(null);
  const [devOpen, setDevOpen] = useState(false);

  // Multiplayer UI state
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [mpMessage, setMpMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const activeRoleIds = getActiveRoleIds(expansionEnabled, playerCount);
  const mpConfigured = isMultiplayerConfigured();

  const handleToggleExpansion = (checked: boolean) => {
    if (lockedRoleId) return; // keep 1x lock integrity
    setExpansionEnabled(checked);
    setPlayerCount(checked ? 10 : 7);
  };

  const handleCreateRoom = () => {
    const code = generateRoomCode();
    const res = multiplayerService.joinRoom(
      code,
      {
        id: `u-${Date.now()}`,
        name: playerName.trim() || 'Host',
        isHost: true,
        joinedAt: new Date().toISOString(),
      },
      setParticipants
    );
    if (!res.ok) {
      setMpMessage(res.error ?? 'Gagal membuat room.');
      return;
    }
    setActiveRoomCode(code);
    setMpMessage(null);
  };

  const handleJoinRoom = () => {
    const code = roomCodeInput.trim().toUpperCase();
    if (code.length < 4) {
      setMpMessage('Masukkan kode room 6 karakter yang valid.');
      return;
    }
    const res = multiplayerService.joinRoom(
      code,
      {
        id: `u-${Date.now()}`,
        name: playerName.trim() || 'Peserta',
        isHost: false,
        joinedAt: new Date().toISOString(),
      },
      setParticipants
    );
    if (!res.ok) {
      setMpMessage(res.error ?? 'Gagal bergabung ke room.');
      return;
    }
    setActiveRoomCode(code);
    setMpMessage(null);
  };

  const lockedRole = lockedRoleId ? ROLES[lockedRoleId] : null;

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#0e1116] overflow-hidden">
      {/* Header */}
      <header className="shrink-0 px-4 py-3 border-b border-[#242e3f] bg-[#11151c] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="audit-stamp text-[10px] text-amber-400 px-1.5 py-0.5 rounded-sm">
              BERKAS AUDIT #2026
            </span>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-100">
              SILUMAN AKUNTAN
            </h1>
          </div>
          <p className="text-[11px] text-slate-400">
            Social Deduction Audit Forensik &amp; Investigasi Korporasi
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenGlossary}
            className="px-2.5 py-1.5 rounded bg-[#1a222e] hover:bg-[#242f40] border border-[#2c384d] text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Index &amp; Glosarium</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-1.5 rounded bg-[#1a222e] hover:bg-[#242f40] border border-[#2c384d] text-slate-300 cursor-pointer"
            aria-label={muted ? 'Aktifkan Suara' : 'Bisukan Suara'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main scrollable lobby card */}
      <main className="flex-1 min-h-0 overflow-y-auto ledger-scroll p-3 sm:p-6 flex justify-center">
        <div className="w-full max-w-3xl space-y-4 my-auto">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-2 bg-[#141922] p-1.5 rounded-md border border-[#242e3f]">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setMode('solo');
              }}
              className={`py-2 px-3 rounded text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                mode === 'solo'
                  ? 'bg-amber-600 text-slate-950'
                  : 'text-slate-300 hover:bg-[#1c2432]'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>Solo Playtest (vs Smart Bot AI)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setMode('multiplayer');
              }}
              className={`py-2 px-3 rounded text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                mode === 'multiplayer'
                  ? 'bg-amber-600 text-slate-950'
                  : 'text-slate-300 hover:bg-[#1c2432]'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Multiplayer Online (6–10)</span>
            </button>
          </div>

          {mode === 'multiplayer' ? (
            <div className="rounded-lg bg-[#141922] border border-[#242e3f] p-4 sm:p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-100">
                    Ruang Sidang Multiplayer (Kode Room)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Arsitektur sinkronisasi room berbasis Supabase Realtime untuk 6–10 pemain.
                  </p>
                </div>
                <span
                  className={`text-[10px] font-mono-ledger px-2 py-0.5 rounded border ${
                    mpConfigured
                      ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                      : 'bg-amber-950/60 text-amber-300 border-amber-800'
                  }`}
                >
                  {mpConfigured ? 'REALTIME AKTIF' : 'BELUM DIKONFIGURASI'}
                </span>
              </div>

              {!mpConfigured ? (
                <div className="p-3.5 rounded bg-[#10141b] border border-amber-800/60 space-y-2">
                  <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
                    <WifiOff className="w-4 h-4" />
                    <span>Server Realtime Belum Terhubung di Deployment Ini</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Untuk mengaktifkan room online, tambahkan{' '}
                    <code className="font-mono-ledger text-amber-200">VITE_SUPABASE_URL</code> dan{' '}
                    <code className="font-mono-ledger text-amber-200">VITE_SUPABASE_ANON_KEY</code>{' '}
                    pada Environment Variables Vercel. Sementara itu, kamu bisa langsung bermain tanpa
                    setup di Mode Solo Playtest melawan Smart Bot AI.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMode('solo')}
                    className="mt-1 px-3 py-2 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Buka Mode Solo Playtest Sekarang
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded bg-[#10141b] border border-[#263042] space-y-2">
                      <div className="text-xs font-bold text-slate-200">Buat Room Baru</div>
                      <button
                        type="button"
                        onClick={handleCreateRoom}
                        className="w-full py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                      >
                        Buat Kode Room 6 Karakter
                      </button>
                    </div>
                    <div className="p-3 rounded bg-[#10141b] border border-[#263042] space-y-2">
                      <div className="text-xs font-bold text-slate-200">Gabung dengan Kode</div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={roomCodeInput}
                          onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                          maxLength={6}
                          placeholder="KODE6X"
                          className="flex-1 px-2.5 py-1.5 rounded bg-[#0e1116] border border-[#2c384d] font-mono-ledger text-xs uppercase text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={handleJoinRoom}
                          className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
                        >
                          Gabung
                        </button>
                      </div>
                    </div>
                  </div>

                  {mpMessage && <div className="text-xs text-red-400">{mpMessage}</div>}

                  {activeRoomCode && (
                    <div className="p-3 rounded bg-[#10141b] border border-emerald-800/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono-ledger text-emerald-300">
                          ROOM AKTIF: <strong>{activeRoomCode}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(activeRoomCode);
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 1500);
                          }}
                          className="text-xs text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                        >
                          {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedCode ? 'Disalin' : 'Salin Kode'}</span>
                        </button>
                      </div>
                      <div className="text-xs text-slate-400">
                        Peserta terhubung ({participants.length}/10):{' '}
                        {participants.map((p) => p.name).join(', ') || playerName}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-lg bg-[#141922] border border-[#242e3f] p-4 sm:p-5 grid md:grid-cols-2 gap-5 items-center">
              {/* Left: Setup + Role Reveal Card */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono-ledger text-slate-400 uppercase">
                    Nama Pegawai
                  </label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    maxLength={24}
                    className="w-full px-3 py-2 rounded bg-[#0e1116] border border-[#2c384d] text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                    placeholder="Nama kamu..."
                  />
                </div>

                {/* Expansion Toggle */}
                <div className="p-3 rounded bg-[#10141b] border border-[#263042] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-100">
                      Mode Ekspansi (8–10 Pemain)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Aktifkan Makelar Faktur, Konsultan Eksternal &amp; Petugas Pajak Independen
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={expansionEnabled}
                    disabled={Boolean(lockedRoleId)}
                    onChange={(e) => handleToggleExpansion(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 cursor-pointer"
                  />
                </div>

                {expansionEnabled && !lockedRoleId && (
                  <div className="flex items-center justify-between text-xs bg-[#10141b] border border-[#263042] rounded px-3 py-2">
                    <span className="text-slate-300">Jumlah Kursi Sidang:</span>
                    <div className="flex gap-1.5">
                      {[8, 9, 10].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setPlayerCount(n)}
                          className={`px-2.5 py-1 rounded font-mono-ledger text-xs font-bold cursor-pointer ${
                            playerCount === n
                              ? 'bg-amber-600 text-slate-950'
                              : 'bg-[#1a222e] text-slate-300'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Role Reveal Card */}
                {lockedRole ? (
                  <div className="p-3.5 rounded-md bg-[#10141b] border border-amber-500/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono-ledger text-amber-400 font-bold">
                        KARTU IDENTITAS TERBUKA
                      </span>
                      <span
                        className={`text-[10px] font-mono-ledger font-bold px-2 py-0.5 rounded ${
                          lockedRole.faction === 'PUTIH'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                            : lockedRole.faction === 'HITAM'
                            ? 'bg-red-950 text-red-300 border border-red-800'
                            : 'bg-violet-950 text-violet-300 border border-violet-800'
                        }`}
                      >
                        {lockedRole.faction === 'PUTIH'
                          ? 'TIM PUTIH'
                          : lockedRole.faction === 'HITAM'
                          ? 'SINDIKAT GELAP'
                          : 'NETRAL SOLO'}
                      </span>
                    </div>
                    <div className="text-base font-extrabold text-slate-100">{lockedRole.name}</div>
                    <div className="text-xs font-mono-ledger text-amber-300">
                      Ability: {lockedRole.abilityName}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{lockedRole.details}</p>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-md bg-[#10141b] border border-dashed border-[#2c384d] text-xs text-slate-400 leading-relaxed">
                    Putar <strong className="text-slate-200">Roda Pemutar Peran</strong> di samping
                    untuk menerima jabatan kantor rahasiamu. Putaran terkunci 1x per pertandingan.
                  </div>
                )}
              </div>

              {/* Right: 1x-Locked Roulette Spinner */}
              <div className="flex flex-col items-center justify-center py-2">
                <RouletteWheel
                  roleIds={activeRoleIds}
                  lockedRoleId={lockedRoleId}
                  onRoleLocked={(r) => setLockedRoleId(r)}
                  onAcceptAndEnter={() => {
                    if (!lockedRoleId) return;
                    onStartMatch({
                      humanName: playerName.trim() || 'Anda',
                      humanRoleId: lockedRoleId,
                      expansionEnabled,
                      playerCount,
                    });
                  }}
                />
              </div>
            </div>
          )}

          {/* Collapsible Dev Mode: Manual Role Picker */}
          {mode === 'solo' && (
            <div className="rounded-md bg-[#11151c] border border-[#222b3a] overflow-hidden">
              <button
                type="button"
                onClick={() => setDevOpen((v) => !v)}
                className="w-full px-3.5 py-2 flex items-center justify-between text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <span className="flex items-center gap-1.5 font-mono-ledger">
                  <Wrench className="w-3.5 h-3.5" />
                  Mode Dev: Pilih Peran Manual (Khusus Playtest)
                </span>
                {devOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {devOpen && (
                <div className="px-3.5 pb-3 pt-1 border-t border-[#1e2634] flex flex-wrap gap-1.5">
                  {activeRoleIds.map((rid) => {
                    const r = ROLES[rid];
                    return (
                      <button
                        key={rid}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onStartMatch({
                            humanName: playerName.trim() || 'Anda',
                            humanRoleId: rid,
                            expansionEnabled,
                            playerCount,
                          });
                        }}
                        className="px-2.5 py-1 rounded bg-[#18202c] hover:bg-amber-600 hover:text-slate-950 border border-[#2b374b] text-[11px] font-medium text-slate-200 transition cursor-pointer"
                      >
                        {r.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
