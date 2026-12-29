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
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { getActiveRoleIds, getRoleSummary, ROLES } from '../data/roles';
import {
  generateRoomCode,
  getInviteLink,
  isMultiplayerConfigured,
  parseRoomCodeFromUrl,
  RoomParticipant,
} from '../services/multiplayer';
import { RoleId, RuleMode } from '../types/game';
import { soundEngine } from '../utils/sound';
import { FactionEmblem, RoleEmblem, SilumanLogo } from './BrandIcons';
import { RouletteWheel } from './RouletteWheel';

interface LobbyScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onOpenGlossary: () => void;
  onStartSoloMatch: (opts: {
    humanName: string;
    humanRoleId: RoleId;
    ruleMode: RuleMode;
    expansionEnabled: boolean;
    playerCount: number;
  }) => void;
  localPeerId: string;
  activeRoomCode: string | null;
  isRoomHost: boolean;
  participants: RoomParticipant[];
  roomStatus: string | null;
  roomError?: string | null;
  onJoinOrCreateRoom: (
    roomCode: string,
    playerName: string,
    asHost: boolean
  ) => { ok: boolean; error?: string };
  onLeaveRoom: () => void;
  onStartMultiplayerMatch: (opts: {
    ruleMode: RuleMode;
    expansionEnabled: boolean;
    playerCount: number;
  }) => void;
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
  roomError,
  onJoinOrCreateRoom,
  onLeaveRoom,
  onStartMultiplayerMatch,
}) => {
  const initialRoomFromUrl = parseRoomCodeFromUrl();
  const [mode, setMode] = useState<'multiplayer' | 'solo'>('multiplayer');
  const [ruleMode, setRuleMode] = useState<RuleMode>('basic');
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
    if (activeRoomCode) setMode('multiplayer');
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

  const effectiveTotalSeats =
    expansionEnabled || participants.length > 7
      ? Math.max(8, Math.min(10, Math.max(playerCount, participants.length)))
      : 7;
  const botFillCount = Math.max(0, effectiveTotalSeats - participants.length);
  const lockedRole = lockedRoleId ? ROLES[lockedRoleId] : null;

  return (
    <div className="bg-stage bg-phase-lobby h-[100dvh] w-full flex flex-col overflow-hidden">
      {/* Subtle Ambient Floating Watermark */}
      <div className="pointer-events-none fixed right-6 bottom-6 opacity-[0.06] animate-float-slow z-0">
        <SilumanLogo className="w-52 h-52" />
      </div>

      {/* Minimal Header */}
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

      {/* Main Stage */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto ledger-scroll px-3 sm:px-6 pb-4 flex justify-center">
        <div className="w-full max-w-2xl space-y-3 my-auto">
          {/* Primary Play Mode Switcher — Multiplayer First */}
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

          {/* Rule Mode Toggle: Mode Dasar (Default) vs Mode Pro */}
          <div className="rounded-lg bg-[#0e131c]/88 backdrop-blur-md border border-slate-800/90 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-heading text-xs font-bold text-slate-300">Aturan Main</span>
              <div className="grid grid-cols-2 gap-1 bg-slate-950/90 p-0.5 rounded-md border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setRuleMode('basic');
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-heading font-bold transition cursor-pointer ${
                    ruleMode === 'basic'
                      ? 'bg-amber-600 text-slate-950'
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
                  className={`px-2.5 py-1 rounded text-[11px] font-heading font-bold transition cursor-pointer ${
                    ruleMode === 'pro'
                      ? 'bg-amber-600 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Mode Pro
                </button>
              </div>
            </div>

            {ruleMode === 'basic' ? (
              <ol className="text-[11px] text-slate-300 space-y-0.5 leading-snug list-decimal list-inside">
                <li>Ada koruptor di kantor yang tiap malam mencuri kas.</li>
                <li>Tiap malam, setiap peran punya 1 aksi simpel (cek, tahan pencairan, bobol kas, atau tandai tumbal).</li>
                <li>Tiap siang, diskusi singkat lalu voting pecat 1 orang.</li>
              </ol>
            ) : (
              <p className="text-[11px] text-slate-400 leading-snug">
                Mode lengkap dengan 5 skema fraud, Rantai 3 Divisi, Opini Audit (WTP–TMP), dan Kamus Audit.
              </p>
            )}
          </div>

          {mode === 'multiplayer' ? (
            <div className="rounded-xl bg-[#0e131c]/88 backdrop-blur-md border border-slate-800/90 p-4 sm:p-5 space-y-4 shadow-2xl">
              {!activeRoomCode ? (
                <>
                  {!mpConfigured && (
                    <div className="px-3 py-2 rounded-lg bg-amber-950/50 border border-amber-700/70 text-xs text-amber-200 flex items-center gap-2">
                      <WifiOff className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>Koneksi Main Bareng belum aktif. Kamu bisa pakai Coba Sendiri dulu.</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <input
                      type="text"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      maxLength={20}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/90 border border-slate-700/80 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                      placeholder="Namamu..."
                    />

                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={!mpConfigured}
                        onClick={handleCreateRoom}
                        className="py-2.5 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-heading font-bold text-sm cursor-pointer transition"
                      >
                        Buat Room Baru
                      </button>

                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={roomCodeInput}
                          onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                          maxLength={6}
                          placeholder="KODE ROOM"
                          className="flex-1 px-3 py-2 rounded-lg bg-slate-950/90 border border-slate-700/80 font-mono-ledger text-sm tracking-widest uppercase text-amber-300 focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          disabled={!mpConfigured}
                          onClick={handleJoinRoom}
                          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:text-slate-500 border border-slate-700 font-heading font-bold text-xs text-slate-100 cursor-pointer transition"
                        >
                          Masuk
                        </button>
                      </div>
                    </div>

                    {(mpMessage || roomError) && <div className="text-xs text-red-400 font-semibold">{mpMessage || roomError}</div>}
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-ledger text-xl font-black tracking-[0.2em] text-amber-300">
                        {activeRoomCode}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(activeRoomCode, () => {
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 1800);
                          })
                        }
                        className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
                        title="Salin Kode"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(getInviteLink(activeRoomCode), () => {
                            setCopiedLink(true);
                            setTimeout(() => setCopiedLink(false), 1800);
                          })
                        }
                        className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Tersalin' : 'Link Ajak Teman'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onLeaveRoom();
                      }}
                      className="px-2.5 py-1.5 rounded bg-red-950/60 hover:bg-red-900/70 border border-red-800/70 text-xs text-red-300 flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar</span>
                    </button>
                  </div>

                  {/* Participants */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono-ledger text-slate-400">
                      <span>Pemain ({participants.length}/{effectiveTotalSeats})</span>
                      {botFillCount > 0 && <span>+{botFillCount} Bot pengisi</span>}
                    </div>
                    <div className="grid sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto ledger-scroll">
                      {participants.map((p, idx) => (
                        <div
                          key={p.id}
                          className="px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between text-xs"
                        >
                          <span className="font-heading font-semibold text-slate-100 truncate">
                            #{idx + 1} {p.name}
                            {p.id === localPeerId && <span className="text-amber-400 ml-1">(Kamu)</span>}
                          </span>
                          {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        </div>
                      ))}
                    </div>
                  </div>

                  {isRoomHost && (
                    <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer">
                      <span className="font-heading text-xs font-bold text-slate-200">
                        Peran Tambahan (10 Pemain)
                      </span>
                      <input
                        type="checkbox"
                        checked={expansionEnabled}
                        onChange={(e) => handleToggleExpansion(e.target.checked)}
                        className="accent-amber-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                  )}

                  {isRoomHost ? (
                    <button
                      type="button"
                      disabled={participants.length < 2}
                      onClick={() => {
                        soundEngine.playClick();
                        onStartMultiplayerMatch({
                          ruleMode,
                          expansionEnabled,
                          playerCount: effectiveTotalSeats,
                        });
                      }}
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-heading font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
                    >
                      <Play className="w-4 h-4" />
                      <span>{participants.length < 2 ? 'Menunggu Minimal 2 Pemain' : 'MULAI GAME'}</span>
                    </button>
                  ) : (
                    <div className="text-center text-xs font-mono-ledger text-amber-300 py-1">
                      Menunggu Host memulai...
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Solo Card */
            <div className="rounded-xl bg-[#0e131c]/88 backdrop-blur-md border border-slate-800/90 p-4 sm:p-5 grid md:grid-cols-2 gap-5 items-center shadow-2xl">
              <div className="space-y-3.5">
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={20}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/90 border border-slate-700/80 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  placeholder="Namamu..."
                />

                <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer">
                  <span className="font-heading text-xs font-bold text-slate-200">
                    Peran Tambahan (10 Pemain)
                  </span>
                  <input
                    type="checkbox"
                    checked={expansionEnabled}
                    disabled={Boolean(lockedRoleId)}
                    onChange={(e) => handleToggleExpansion(e.target.checked)}
                    className="accent-amber-500 w-4 h-4 cursor-pointer"
                  />
                </label>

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
                        {getRoleSummary(lockedRole.id, activeRoleIds.includes('pemalsu_ttd'))}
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
                  onRoleLocked={(r) => setLockedRoleId(r)}
                  onAcceptAndEnter={() => {
                    if (!lockedRoleId) return;
                    onStartSoloMatch({
                      humanName: playerName.trim() || 'Kamu',
                      humanRoleId: lockedRoleId,
                      ruleMode,
                      expansionEnabled,
                      playerCount,
                    });
                  }}
                />
              </div>
            </div>
          )}

          {/* Subtle Dev Quick-Role Picker (Solo) */}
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
                            expansionEnabled,
                            playerCount,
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
