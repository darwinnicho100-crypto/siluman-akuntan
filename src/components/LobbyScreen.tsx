import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  Play,
  Plus,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { getActiveRoleIds, PLAYER_COUNT, ROLES } from '../data/roles';
import {
  generateRoomCode,
  getInviteLink,
  isMultiplayerConfigured,
  parseRoomCodeFromUrl,
  RoomParticipant,
} from '../services/multiplayer';
import { LobbyBot, RoleId, RuleMode } from '../types/game';
import { soundEngine } from '../utils/sound';
import { FactionEmblem, RoleEmblem, SilumanLogo } from './BrandIcons';
import { RouletteWheel } from './RouletteWheel';

interface LobbyScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onOpenGlossary: () => void;
  disallowKaryawanRandom: boolean;
  onStartSoloMatch: (opts: {
    humanName: string;
    humanRoleId?: RoleId;
    ruleMode: RuleMode;
  }) => void;
  localPeerId: string;
  activeRoomCode: string | null;
  isRoomHost: boolean;
  participants: RoomParticipant[];
  lobbyBots: LobbyBot[];
  roomStatus: string | null;
  roomError?: string | null;
  onJoinOrCreateRoom: (
    roomCode: string,
    playerName: string,
    asHost: boolean
  ) => { ok: boolean; error?: string };
  onLeaveRoom: () => void;
  onAddLobbyBot: () => void;
  onRemoveLobbyBot: (botId: string) => void;
  onFillLobbyBots: () => void;
  onStartMultiplayerMatch: (opts: { ruleMode: RuleMode }) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  muted,
  onToggleMute,
  onOpenGlossary,
  disallowKaryawanRandom,
  onStartSoloMatch,
  localPeerId,
  activeRoomCode,
  isRoomHost,
  participants,
  lobbyBots,
  roomError,
  onJoinOrCreateRoom,
  onLeaveRoom,
  onAddLobbyBot,
  onRemoveLobbyBot,
  onFillLobbyBots,
  onStartMultiplayerMatch,
}) => {
  const initialRoomFromUrl = parseRoomCodeFromUrl();
  const [mode, setMode] = useState<'multiplayer' | 'solo'>('multiplayer');
  const [ruleMode, setRuleMode] = useState<RuleMode>('basic');
  const [playerName, setPlayerName] = useState('Darwin');
  const [lockedRoleId, setLockedRoleId] = useState<RoleId | null>(null);
  const [devOpen, setDevOpen] = useState(false);

  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomFromUrl ?? '');
  const [mpMessage, setMpMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (activeRoomCode) setMode('multiplayer');
  }, [activeRoomCode]);

  const activeRoleIds = getActiveRoleIds();
  const mpConfigured = isMultiplayerConfigured();

  const handleCreateRoom = () => {
    soundEngine.playClick();
    const code = generateRoomCode();
    const res = onJoinOrCreateRoom(code, playerName.trim() || 'Host', true);
    setMpMessage(res.ok ? null : res.error ?? 'Gagal membuat room.');
  };

  const handleJoinRoom = () => {
    soundEngine.playClick();
    const code = roomCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) {
      setMpMessage('Kode room minimal 4 karakter.');
      return;
    }
    const res = onJoinOrCreateRoom(code, playerName.trim() || 'Pemain', false);
    setMpMessage(res.ok ? null : res.error ?? 'Gagal masuk room.');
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

  const totalSeatsFilled = participants.length + lobbyBots.length;
  const canStartMultiplayer = isRoomHost && totalSeatsFilled === PLAYER_COUNT;
  const lockedRole = lockedRoleId ? ROLES[lockedRoleId] : null;

  const seatSlots = Array.from({ length: PLAYER_COUNT }, (_, idx) => {
    if (idx < participants.length) {
      return { kind: 'human' as const, seat: idx + 1, participant: participants[idx] };
    }
    const botIdx = idx - participants.length;
    if (botIdx < lobbyBots.length) {
      return { kind: 'bot' as const, seat: idx + 1, bot: lobbyBots[botIdx] };
    }
    return { kind: 'empty' as const, seat: idx + 1 };
  });

  return (
    <div className="bg-stage bg-phase-lobby h-[100dvh] w-full flex flex-col overflow-hidden">
      <div className="pointer-events-none fixed right-6 bottom-6 opacity-[0.06] animate-float-slow z-0">
        <SilumanLogo className="w-52 h-52" />
      </div>

      <header className="relative z-10 shrink-0 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <SilumanLogo className="w-9 h-9" />
          <h1 className="font-display text-lg sm:text-xl font-black tracking-[0.14em] text-amber-300">
            SILUMAN AKUNTAN
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          {ruleMode === 'pro' && (
            <button
              type="button"
              onClick={onOpenGlossary}
              className="p-2 rounded-md bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-amber-400 cursor-pointer transition"
              title="Kamus Audit (Mode Pro)"
              aria-label="Kamus Audit"
            >
              <BookOpen className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-md bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 cursor-pointer transition"
            aria-label="Suara"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto ledger-scroll px-3 sm:px-6 pb-4 flex justify-center">
        <div className="w-full max-w-2xl space-y-3 my-auto">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-950/75 p-1 rounded-lg border border-slate-800/80 backdrop-blur-md">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setMode('multiplayer');
              }}
              className={`py-2 rounded-md font-heading text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                mode === 'multiplayer'
                  ? 'bg-amber-600 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Main Bareng</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (activeRoomCode) onLeaveRoom();
                setMode('solo');
              }}
              className={`py-2 rounded-md font-heading text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                mode === 'solo'
                  ? 'bg-amber-600 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-900'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>Coba Sendiri</span>
            </button>
          </div>

          <div className="rounded-lg bg-[#0e131c]/88 backdrop-blur-md border border-slate-800/90 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono-ledger text-slate-400">
                10 PEMAIN • 10 PERAN UNIK
              </span>
              <div className="inline-flex rounded-md bg-slate-950 p-0.5 border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setRuleMode('basic');
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-heading font-bold cursor-pointer transition ${
                    ruleMode === 'basic'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Mode Dasar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setRuleMode('pro');
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-heading font-bold cursor-pointer transition ${
                    ruleMode === 'pro'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Mode Pro
                </button>
              </div>
            </div>

            {mode === 'multiplayer' && !activeRoomCode && (
              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-mono-ledger text-slate-400 mb-1">
                    NAMA KAMU
                  </label>
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Masukkan nama..."
                    className="w-full px-3 py-2 rounded-md bg-slate-950 border border-slate-700/90 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

                {!mpConfigured ? (
                  <div className="p-2.5 rounded-md bg-red-950/40 border border-red-800/70 text-xs text-red-200 flex items-center gap-2">
                    <WifiOff className="w-4 h-4 shrink-0" />
                    <span>Server Main Bareng belum aktif. Pakai tab Coba Sendiri dulu.</span>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCreateRoom}
                      className="py-2.5 px-3 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
                    >
                      <Crown className="w-4 h-4" />
                      <span>Buat Room Baru</span>
                    </button>

                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        maxLength={6}
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        placeholder="KODE ROOM"
                        className="flex-1 min-w-0 px-2.5 py-2 rounded-md bg-slate-950 border border-slate-700/90 font-mono-ledger text-xs sm:text-sm uppercase tracking-widest text-amber-300 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={handleJoinRoom}
                        className="px-3.5 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-heading font-bold text-xs sm:text-sm cursor-pointer transition"
                      >
                        Masuk
                      </button>
                    </div>
                  </div>
                )}

                {(mpMessage || roomError) && (
                  <div className="text-xs text-red-300 bg-red-950/40 border border-red-800/70 rounded px-2.5 py-1.5">
                    {mpMessage ?? roomError}
                  </div>
                )}
              </div>
            )}

            {mode === 'multiplayer' && activeRoomCode && (
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-md px-3 py-2">
                  <div>
                    <div className="text-[10px] font-mono-ledger text-slate-400">KODE ROOM</div>
                    <div className="font-mono-ledger text-lg font-bold tracking-[0.2em] text-amber-300">
                      {activeRoomCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(activeRoomCode, () => {
                          setCopiedCode(true);
                          window.setTimeout(() => setCopiedCode(false), 1800);
                        })
                      }
                      className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Salin</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(getInviteLink(activeRoomCode), () => {
                          setCopiedLink(true);
                          window.setTimeout(() => setCopiedLink(false), 1800);
                        })
                      }
                      className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
                      <span>Link</span>
                    </button>
                    <button
                      type="button"
                      onClick={onLeaveRoom}
                      className="p-1.5 rounded bg-red-950/60 hover:bg-red-900/70 border border-red-800/70 text-red-300 cursor-pointer"
                      title="Keluar Room"
                      aria-label="Keluar Room"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono-ledger text-slate-300">
                    <span>
                      KURSI TERISI: <strong className="text-amber-300">{totalSeatsFilled}/10</strong>
                    </span>
                    <span className="text-slate-400">
                      {participants.length} pemain • {lobbyBots.length} bot
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {seatSlots.map((slot) => {
                      if (slot.kind === 'human') {
                        const p = slot.participant;
                        return (
                          <div
                            key={p.id}
                            className="px-2.5 py-1.5 rounded-md bg-slate-950/90 border border-slate-700/90 flex items-center justify-between gap-1.5 text-xs"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono-ledger text-[10px] text-slate-500">
                                #{slot.seat}
                              </span>
                              {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                              <span className="font-heading font-bold text-slate-100 truncate">
                                {p.name}
                              </span>
                            </div>
                            {p.id === localPeerId && (
                              <span className="text-[10px] font-mono-ledger text-amber-400 shrink-0">
                                Kamu
                              </span>
                            )}
                          </div>
                        );
                      }

                      if (slot.kind === 'bot') {
                        const b = slot.bot;
                        return (
                          <div
                            key={b.id}
                            className="px-2.5 py-1.5 rounded-md bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-1.5 text-xs"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono-ledger text-[10px] text-slate-500">
                                #{slot.seat}
                              </span>
                              <Bot className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                              <span className="font-heading font-semibold text-slate-300 truncate">
                                {b.name}
                              </span>
                            </div>
                            {isRoomHost ? (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onRemoveLobbyBot(b.id);
                                }}
                                className="p-0.5 rounded hover:bg-red-950 text-slate-400 hover:text-red-300 cursor-pointer shrink-0"
                                title="Hapus bot"
                                aria-label={`Hapus ${b.name}`}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <span className="text-[10px] font-mono-ledger text-sky-400 shrink-0">
                                Bot
                              </span>
                            )}
                          </div>
                        );
                      }

                      return (
                        <div
                          key={`empty-${slot.seat}`}
                          className="px-2.5 py-1.5 rounded-md bg-slate-950/35 border border-dashed border-slate-800 flex items-center gap-1.5 text-xs text-slate-500"
                        >
                          <span className="font-mono-ledger text-[10px]">#{slot.seat}</span>
                          <span>Kursi kosong</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {isRoomHost ? (
                  <div className="space-y-2 pt-0.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={totalSeatsFilled >= PLAYER_COUNT}
                        onClick={() => {
                          soundEngine.playClick();
                          onAddLobbyBot();
                        }}
                        className="py-2 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-600 border border-slate-700 text-slate-100 font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Bot</span>
                      </button>
                      <button
                        type="button"
                        disabled={totalSeatsFilled >= PLAYER_COUNT}
                        onClick={() => {
                          soundEngine.playClick();
                          onFillLobbyBots();
                        }}
                        className="py-2 px-2.5 rounded-md bg-sky-900/70 hover:bg-sky-800/80 disabled:bg-slate-900 disabled:text-slate-600 border border-sky-700/70 text-sky-100 font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <Bot className="w-3.5 h-3.5" />
                        <span>Isi Semua Bot</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={!canStartMultiplayer}
                      onClick={() => {
                        soundEngine.playClick();
                        onStartMultiplayerMatch({ ruleMode });
                      }}
                      className="w-full py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-heading font-extrabold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
                    >
                      <Play className="w-4 h-4" />
                      <span>
                        {canStartMultiplayer
                          ? 'MULAI GAME (10 PEMAIN)'
                          : `BUTUH 10 PEMAIN (${totalSeatsFilled}/10)`}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="text-center text-xs font-mono-ledger text-amber-300 bg-slate-950/70 border border-slate-800 rounded-md py-2">
                    Menunggu Host melengkapi 10 kursi dan memulai game...
                  </div>
                )}
              </div>
            )}
          </div>

          {mode === 'solo' && (
            <div className="rounded-lg bg-[#0e131c]/88 backdrop-blur-md border border-slate-800/90 p-3 sm:p-4 grid md:grid-cols-[1fr_auto] gap-4 items-center">
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-mono-ledger text-slate-400 mb-1">
                    NAMA KAMU
                  </label>
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Masukkan nama..."
                    className="w-full px-3 py-2 rounded-md bg-slate-950 border border-slate-700/90 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

                {!lockedRole && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onStartSoloMatch({
                        humanName: playerName.trim() || 'Kamu',
                        ruleMode,
                      });
                    }}
                    className="w-full py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-heading font-extrabold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Play className="w-4 h-4" />
                    <span>MAIN SOLO (1 + 9 BOT)</span>
                  </button>
                )}

                {lockedRole && (
                  <div className="animate-card-in p-3 rounded-lg bg-slate-950/85 border border-amber-500/80 flex items-start gap-3">
                    <RoleEmblem roleId={lockedRole.id} className="w-10 h-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="font-heading text-sm font-bold text-slate-100 truncate">
                        {lockedRole.name}
                      </div>
                      <div className="text-[11px] font-mono-ledger text-amber-400 truncate">
                        {lockedRole.abilityName}
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                        {lockedRole.summary}
                      </p>
                    </div>
                    <FactionEmblem faction={lockedRole.faction} className="w-5 h-5 shrink-0" />
                  </div>
                )}
              </div>

              <div className="flex justify-center">
                <RouletteWheel
                  roleIds={activeRoleIds}
                  lockedRoleId={lockedRoleId}
                  excludedRandomRoleIds={disallowKaryawanRandom ? ['karyawan'] : undefined}
                  onRoleLocked={(r) => setLockedRoleId(r)}
                  onAcceptAndEnter={() => {
                    if (!lockedRoleId) return;
                    onStartSoloMatch({
                      humanName: playerName.trim() || 'Kamu',
                      humanRoleId: lockedRoleId,
                      ruleMode,
                    });
                  }}
                />
              </div>
            </div>
          )}

          {mode === 'solo' && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setDevOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[11px] font-mono-ledger text-slate-500 hover:text-amber-400 cursor-pointer transition"
              >
                <Wrench className="w-3 h-3" />
                <span>Dev: Pilih Peran</span>
              </button>

              {devOpen && (
                <div className="mt-2 p-2.5 rounded-lg bg-slate-950/85 border border-slate-800 flex flex-wrap justify-center gap-1.5">
                  {activeRoleIds.map((rid) => {
                    const r = ROLES[rid];
                    return (
                      <button
                        key={rid}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onStartSoloMatch({
                            humanName: playerName.trim() || 'Kamu',
                            humanRoleId: rid,
                            ruleMode,
                          });
                        }}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-amber-600 hover:text-slate-950 border border-slate-700 text-[11px] font-heading font-semibold text-slate-200 flex items-center gap-1 cursor-pointer transition"
                      >
                        <RoleEmblem roleId={rid} className="w-3.5 h-3.5" />
                        <span>{r.shortName}</span>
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
