import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Link2,
  LogOut,
  Play,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { getActiveRoleIds, ROLES } from '../data/roles';
import {
  generateRoomCode,
  getInviteLink,
  isMultiplayerConfigured,
  parseRoomCodeFromUrl,
  RoomParticipant,
} from '../services/multiplayer';
import { RoleId } from '../types/game';
import { soundEngine } from '../utils/sound';
import { RouletteWheel } from './RouletteWheel';

interface LobbyScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onOpenGlossary: () => void;
  onStartSoloMatch: (opts: {
    humanName: string;
    humanRoleId: RoleId;
    expansionEnabled: boolean;
    playerCount: number;
  }) => void;
  // Multiplayer room state managed by App
  localPeerId: string;
  activeRoomCode: string | null;
  isRoomHost: boolean;
  participants: RoomParticipant[];
  roomStatus: string | null;
  onJoinOrCreateRoom: (roomCode: string, playerName: string, asHost: boolean) => { ok: boolean; error?: string };
  onLeaveRoom: () => void;
  onStartMultiplayerMatch: (opts: { expansionEnabled: boolean; playerCount: number }) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  muted,
  onToggleMute,
  onOpenGlossary,
  onStartSoloMatch,
  localPeerId,
  activeRoomCode,
  isRoomHost,
  participants,
  roomStatus,
  onJoinOrCreateRoom,
  onLeaveRoom,
  onStartMultiplayerMatch,
}) => {
  const initialRoomFromUrl = parseRoomCodeFromUrl();
  const [mode, setMode] = useState<'solo' | 'multiplayer'>(
    initialRoomFromUrl || activeRoomCode ? 'multiplayer' : 'solo'
  );
  const [playerName, setPlayerName] = useState('Darwin');
  const [expansionEnabled, setExpansionEnabled] = useState(false);
  const [playerCount, setPlayerCount] = useState(7);
  const [lockedRoleId, setLockedRoleId] = useState<RoleId | null>(null);
  const [devOpen, setDevOpen] = useState(false);

  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomFromUrl ?? '');
  const [mpMessage, setMpMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (activeRoomCode) {
      setMode('multiplayer');
    }
  }, [activeRoomCode]);

  const activeRoleIds = getActiveRoleIds(expansionEnabled, playerCount);
  const mpConfigured = isMultiplayerConfigured();

  const handleToggleExpansion = (checked: boolean) => {
    if (lockedRoleId && mode === 'solo') return;
    setExpansionEnabled(checked);
    setPlayerCount(checked ? 10 : 7);
  };

  const handleCreateRoom = () => {
    soundEngine.playClick();
    const code = generateRoomCode();
    const res = onJoinOrCreateRoom(code, playerName.trim() || 'Host', true);
    if (!res.ok) {
      setMpMessage(res.error ?? 'Gagal membuat room.');
    } else {
      setMpMessage(null);
    }
  };

  const handleJoinRoom = () => {
    soundEngine.playClick();
    const code = roomCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) {
      setMpMessage('Masukkan kode room 6 karakter yang valid.');
      return;
    }
    const res = onJoinOrCreateRoom(code, playerName.trim() || 'Peserta', false);
    if (!res.ok) {
      setMpMessage(res.error ?? 'Gagal bergabung ke room.');
    } else {
      setMpMessage(null);
    }
  };

  const copyText = async (text: string, onDone: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    soundEngine.playClick();
    onDone();
  };

  const effectiveTotalSeats = expansionEnabled || participants.length > 7
    ? Math.max(8, Math.min(10, Math.max(playerCount, participants.length)))
    : 7;
  const botFillCount = Math.max(0, effectiveTotalSeats - participants.length);
  const lockedRole = lockedRoleId ? ROLES[lockedRoleId] : null;

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#0e1116] overflow-hidden">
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

      <main className="flex-1 min-h-0 overflow-y-auto ledger-scroll p-3 sm:p-6 flex justify-center">
        <div className="w-full max-w-3xl space-y-4 my-auto">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-2 bg-[#141922] p-1.5 rounded-md border border-[#242e3f]">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (activeRoomCode) onLeaveRoom();
                setMode('solo');
              }}
              className={`py-2 px-3 rounded text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                mode === 'solo'
                  ? 'bg-amber-600 text-slate-950'
                  : 'text-slate-300 hover:bg-[#1c2432]'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>Solo Playtest (vs Bot AI)</span>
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
              <span>Multiplayer Online (2–10)</span>
            </button>
          </div>

          {mode === 'multiplayer' ? (
            <div className="rounded-lg bg-[#141922] border border-[#242e3f] p-4 sm:p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-100">
                    Ruang Sidang Multiplayer (Kode Room &amp; Link Undangan)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Main bareng 2–10 teman lintas HP/laptop secara real-time. Kursi kosong otomatis diisi Smart Bot AI.
                  </p>
                </div>
                <span
                  className={`text-[10px] font-mono-ledger px-2 py-0.5 rounded border shrink-0 ${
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
                    <span>Server Realtime Belum Terhubung</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Tambahkan <code className="font-mono-ledger text-amber-200">VITE_SUPABASE_URL</code> dan{' '}
                    <code className="font-mono-ledger text-amber-200">VITE_SUPABASE_ANON_KEY</code> pada Environment Variables.
                    Sementara itu, kamu bisa langsung bermain di Mode Solo Playtest.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMode('solo')}
                    className="mt-1 px-3 py-2 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Buka Mode Solo Playtest
                  </button>
                </div>
              ) : !activeRoomCode ? (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-mono-ledger text-slate-400 uppercase">
                      Nama Pegawai Kamu
                    </label>
                    <input
                      type="text"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      maxLength={24}
                      className="w-full px-3 py-2 rounded bg-[#0e1116] border border-[#2c384d] text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                      placeholder="Masukkan namamu..."
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded bg-[#10141b] border border-[#263042] space-y-2.5">
                      <div className="text-xs font-bold text-slate-100">Buat Room Baru (Sebagai Host)</div>
                      <p className="text-[11px] text-slate-400">
                        Dapatkan kode 6 karakter &amp; link undangan untuk dibagikan ke teman.
                      </p>
                      <button
                        type="button"
                        onClick={handleCreateRoom}
                        className="w-full py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer transition"
                      >
                        Buat Room Sekarang
                      </button>
                    </div>

                    <div className="p-3.5 rounded bg-[#10141b] border border-[#263042] space-y-2.5">
                      <div className="text-xs font-bold text-slate-100">Gabung Room Teman</div>
                      <p className="text-[11px] text-slate-400">
                        Masukkan kode room 6 karakter dari Host atau buka link undangan.
                      </p>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={roomCodeInput}
                          onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                          maxLength={6}
                          placeholder="KODE6X"
                          className="flex-1 px-2.5 py-2 rounded bg-[#0e1116] border border-[#2c384d] font-mono-ledger text-xs uppercase text-slate-100 tracking-widest"
                        />
                        <button
                          type="button"
                          onClick={handleJoinRoom}
                          className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer transition"
                        >
                          Gabung
                        </button>
                      </div>
                    </div>
                  </div>

                  {mpMessage && <div className="text-xs text-red-400">{mpMessage}</div>}
                </div>
              ) : (
                /* Inside Active Multiplayer Room Lobby */
                <div className="space-y-4">
                  <div className="p-3.5 rounded-md bg-[#10141b] border border-emerald-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-mono-ledger text-emerald-400 uppercase">
                        ROOM AKTIF {roomStatus ? `• ${roomStatus}` : ''}
                      </div>
                      <div className="text-2xl font-mono-ledger font-extrabold tracking-[0.2em] text-slate-100">
                        {activeRoomCode}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          copyText(activeRoomCode, () => {
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 1800);
                          })
                        }
                        className="px-3 py-1.5 rounded bg-[#1a222e] hover:bg-[#242f40] border border-[#2c384d] text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
                        <span>{copiedCode ? 'Kode Disalin' : 'Salin Kode'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          copyText(getInviteLink(activeRoomCode), () => {
                            setCopiedLink(true);
                            setTimeout(() => setCopiedLink(false), 1800);
                          })
                        }
                        className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Link Disalin!' : 'Salin Link Undangan'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={onLeaveRoom}
                        className="px-2.5 py-1.5 rounded bg-red-950/60 hover:bg-red-900/60 border border-red-800/70 text-red-300 text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </div>

                  {/* Participant List + Bot Fill Summary */}
                  <div className="p-3.5 rounded-md bg-[#10141b] border border-[#263042] space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-100">
                        Daftar Pegawai di Ruang Tunggu ({participants.length}/{effectiveTotalSeats})
                      </span>
                      <span className="text-[11px] font-mono-ledger text-amber-300">
                        {participants.length} pemain hadir • {botFillCount} kursi kosong akan diisi Bot AI
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-2">
                      {participants.map((p, idx) => (
                        <div
                          key={p.id}
                          className="px-3 py-2 rounded bg-[#151c27] border border-[#263042] flex items-center justify-between text-xs"
                        >
                          <span className="font-semibold text-slate-100 flex items-center gap-1.5 truncate">
                            <span className="font-mono-ledger text-slate-500">#{idx + 1}</span>
                            <span className="truncate">{p.name}</span>
                            {p.id === localPeerId && (
                              <span className="text-amber-400 text-[10px]">(Kamu)</span>
                            )}
                          </span>
                          {p.isHost && (
                            <span className="text-[10px] font-mono-ledger px-1.5 py-0.5 rounded bg-amber-950/70 text-amber-300 border border-amber-700/60 flex items-center gap-1 shrink-0">
                              <Crown className="w-3 h-3" />
                              HOST
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Host Controls */}
                  {isRoomHost ? (
                    <div className="space-y-3">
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
                          onChange={(e) => handleToggleExpansion(e.target.checked)}
                          className="w-4 h-4 accent-amber-500 cursor-pointer"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={participants.length < 2}
                        onClick={() => {
                          soundEngine.playClick();
                          onStartMultiplayerMatch({
                            expansionEnabled,
                            playerCount: effectiveTotalSeats,
                          });
                        }}
                        className="w-full py-3 rounded bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
                      >
                        <Play className="w-4 h-4" />
                        <span>
                          {participants.length < 2
                            ? `MENUNGGU MINIMAL 2 PEMAIN (${participants.length}/2 HADIR)`
                            : `MULAI PERTANDINGAN (${participants.length} PEMAIN + ${botFillCount} BOT AI)`}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 rounded bg-[#10141b] border border-[#263042] text-center text-xs font-mono-ledger text-amber-300">
                      Menunggu Host memulai sidang audit...
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Solo Playtest Lobby */
            <div className="rounded-lg bg-[#141922] border border-[#242e3f] p-4 sm:p-5 grid md:grid-cols-2 gap-5 items-center">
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

              <div className="flex flex-col items-center justify-center py-2">
                <RouletteWheel
                  roleIds={activeRoleIds}
                  lockedRoleId={lockedRoleId}
                  onRoleLocked={(r) => setLockedRoleId(r)}
                  onAcceptAndEnter={() => {
                    if (!lockedRoleId) return;
                    onStartSoloMatch({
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

          {/* Collapsible Dev Mode: Manual Role Picker (Solo only) */}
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
                          onStartSoloMatch({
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
