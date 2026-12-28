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
import { FactionEmblem, RoleEmblem, SilumanLogo } from './BrandIcons';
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
  localPeerId: string;
  activeRoomCode: string | null;
  isRoomHost: boolean;
  participants: RoomParticipant[];
  roomStatus: string | null;
  onJoinOrCreateRoom: (
    roomCode: string,
    playerName: string,
    asHost: boolean
  ) => { ok: boolean; error?: string };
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
    const res = onJoinOrCreateRoom(code, playerName.trim() || 'Peserta', false);
    setMpMessage(res.ok ? null : res.error ?? 'Gagal bergabung.');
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
          <button
            type="button"
            onClick={onOpenGlossary}
            className="p-2 rounded-md bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-amber-400 cursor-pointer transition"
            title="Glosarium"
            aria-label="Glosarium"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-md bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 cursor-pointer transition"
            aria-label="Audio"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto ledger-scroll px-3 sm:px-6 pb-4 flex justify-center">
        <div className="w-full max-w-2xl space-y-3.5 my-auto">
          {/* Compact Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-950/75 p-1 rounded-lg border border-slate-800/80 backdrop-blur-md">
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
              <span>Solo</span>
            </button>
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
              <span>Multiplayer</span>
            </button>
          </div>

          {mode === 'multiplayer' ? (
            <div className="rounded-xl bg-[#0e131c]/88 backdrop-blur-md border border-slate-800/90 p-4 sm:p-5 space-y-4 shadow-2xl">
              {!mpConfigured ? (
                <div className="text-center py-6 space-y-3">
                  <WifiOff className="w-8 h-8 text-amber-400 mx-auto" />
                  <div className="font-heading text-sm font-bold text-slate-100">
                    Realtime Belum Aktif
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode('solo')}
                    className="px-4 py-2 rounded-md bg-amber-600 hover:bg-amber-500 text-slate-950 font-heading font-bold text-xs cursor-pointer"
                  >
                    Main Solo
                  </button>
                </div>
              ) : !activeRoomCode ? (
                <div className="space-y-3.5">
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    maxLength={20}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/90 border border-slate-700/80 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                    placeholder="Nama kamu..."
                  />

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleCreateRoom}
                      className="py-3 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-heading font-bold text-sm cursor-pointer transition"
                    >
                      + Buat Room
                    </button>

                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        maxLength={6}
                        placeholder="KODE"
                        className="flex-1 px-3 py-2 rounded-lg bg-slate-950/90 border border-slate-700/80 font-mono-ledger text-sm uppercase text-slate-100 tracking-widest text-center"
                      />
                      <button
                        type="button"
                        onClick={handleJoinRoom}
                        className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-heading font-bold text-sm cursor-pointer transition"
                      >
                        Gabung
                      </button>
                    </div>
                  </div>
                  {mpMessage && <div className="text-xs text-red-400 text-center">{mpMessage}</div>}
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="p-3 rounded-lg bg-slate-950/80 border border-emerald-700/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono-ledger text-2xl font-extrabold tracking-[0.22em] text-amber-300">
                      {activeRoomCode}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          copyText(activeRoomCode, () => {
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 1600);
                          })
                        }
                        className="p-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        title="Salin Kode"
                      >
                        {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(getInviteLink(activeRoomCode), () => {
                            setCopiedLink(true);
                            setTimeout(() => setCopiedLink(false), 1600);
                          })
                        }
                        className="px-3 py-2 rounded-md bg-amber-600 hover:bg-amber-500 text-slate-950 font-heading font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Disalin' : 'Undang'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onLeaveRoom}
                        className="p-2 rounded-md bg-red-950/70 hover:bg-red-900/70 text-red-300 cursor-pointer"
                        title="Keluar Room"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono-ledger text-slate-400">
                    <span>{participants.length} Pemain • +{botFillCount} Bot</span>
                    {isRoomHost && (
                      <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                        <input
                          type="checkbox"
                          checked={expansionEnabled}
                          onChange={(e) => handleToggleExpansion(e.target.checked)}
                          className="accent-amber-500"
                        />
                        <span>Ekspansi (10)</span>
                      </label>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {participants.map((p, idx) => (
                      <div
                        key={p.id}
                        className="px-2.5 py-2 rounded-md bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <span className="font-heading font-semibold text-slate-100 truncate">
                          #{idx + 1} {p.name}
                          {p.id === localPeerId && <span className="text-amber-400 ml-1">★</span>}
                        </span>
                        {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      </div>
                    ))}
                  </div>

                  {isRoomHost ? (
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
                      className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-heading font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition"
                    >
                      <Play className="w-4 h-4" />
                      <span>{participants.length < 2 ? 'Menunggu Minimal 2 Pemain' : 'MULAI SIDANG'}</span>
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
            /* Clean Solo Playtest Card */
            <div className="rounded-xl bg-[#0e131c]/88 backdrop-blur-md border border-slate-800/90 p-4 sm:p-5 grid md:grid-cols-2 gap-5 items-center shadow-2xl">
              <div className="space-y-3.5">
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={20}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950/90 border border-slate-700/80 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  placeholder="Nama pegawai..."
                />

                <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800 cursor-pointer">
                  <span className="font-heading text-xs font-bold text-slate-200">
                    Mode Ekspansi (10 Peran)
                  </span>
                  <input
                    type="checkbox"
                    checked={expansionEnabled}
                    disabled={Boolean(lockedRoleId)}
                    onChange={(e) => handleToggleExpansion(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 cursor-pointer"
                  />
                </label>

                {lockedRole && (
                  <div className="animate-card-in p-3 rounded-lg bg-slate-950/85 border border-amber-500/80 flex items-center gap-3">
                    <RoleEmblem roleId={lockedRole.id} className="w-10 h-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-heading font-bold text-sm text-slate-100 truncate">
                          {lockedRole.name}
                        </span>
                        <FactionEmblem faction={lockedRole.faction} className="w-4 h-4 shrink-0" />
                      </div>
                      <div className="text-xs font-mono-ledger text-amber-400">
                        {lockedRole.abilityName}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col items-center justify-center">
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

          {/* Subtle Dev Mode Link (Solo only) */}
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
                            humanName: playerName.trim() || 'Anda',
                            humanRoleId: rid,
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
