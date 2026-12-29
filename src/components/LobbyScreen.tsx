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
import { GameButton } from './GameButton';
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
      <header
        className="relative z-10 shrink-0 px-4 py-2 flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--panel-malam)',
          borderBottom: '2px solid var(--garis-malam)',
          color: 'var(--teks-malam)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <SilumanLogo className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <h1
              className="text-[20px] font-bold tracking-[0.08em] leading-none truncate"
              style={{ color: 'var(--kuning)' }}
            >
              SILUMAN AKUNTAN
            </h1>
            <div
              className="text-[12px] font-mono-ledger leading-tight"
              style={{ color: 'var(--teks-malam-redup)' }}
            >
              BERKAS AUDIT • 10 KURSI
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {ruleMode === 'pro' && (
            <GameButton
              variant="ikon"
              theme="dark"
              onClick={onOpenGlossary}
              title="Kamus Audit (Mode Pro)"
              aria-label="Kamus Audit"
            >
              <BookOpen className="w-4 h-4" />
            </GameButton>
          )}
          <GameButton
            variant="ikon"
            theme="dark"
            onClick={onToggleMute}
            aria-label="Suara"
          >
            {muted ? (
              <VolumeX className="w-4 h-4" style={{ color: 'var(--teks-bahaya)' }} />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </GameButton>
        </div>
      </header>

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto ledger-scroll px-3 sm:px-6 py-4 flex justify-center">
        <div className="w-full max-w-2xl space-y-0 my-auto">
          {/* Folder Tabs: Main Bareng | Coba Sendiri */}
          <div className="grid grid-cols-2 gap-1 px-1">
            <GameButton
              variant="tab"
              size="sedang"
              theme="dark"
              active={mode === 'multiplayer'}
              onClick={() => {
                soundEngine.playClick();
                setMode('multiplayer');
              }}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Main Bareng</span>
            </GameButton>
            <GameButton
              variant="tab"
              size="sedang"
              theme="dark"
              active={mode === 'solo'}
              onClick={() => {
                soundEngine.playClick();
                if (activeRoomCode) onLeaveRoom();
                setMode('solo');
              }}
            >
              <Bot className="w-4 h-4 shrink-0" />
              <span>Coba Sendiri</span>
            </GameButton>
          </div>

          {/* Main Folder Panel */}
          <div
            className="rounded-[3px] p-4 space-y-4"
            style={{
              backgroundColor: 'var(--panel-malam)',
              border: '2px solid var(--garis-malam)',
              color: 'var(--teks-malam)',
            }}
          >
            {/* Rule Mode Header */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 pb-3"
              style={{ borderBottom: '1px solid var(--garis-malam)' }}
            >
              <span
                className="text-[12px] font-mono-ledger font-semibold"
                style={{ color: 'var(--teks-malam-redup)' }}
              >
                10 PEMAIN • 10 PERAN UNIK
              </span>
              <div className="inline-flex gap-1">
                <GameButton
                  variant="garis"
                  size="sedang"
                  theme="dark"
                  active={ruleMode === 'basic'}
                  onClick={() => {
                    soundEngine.playClick();
                    setRuleMode('basic');
                  }}
                  className="!mb-0 !shadow-none !translate-y-0"
                >
                  Mode Dasar
                </GameButton>
                <GameButton
                  variant="garis"
                  size="sedang"
                  theme="dark"
                  active={ruleMode === 'pro'}
                  onClick={() => {
                    soundEngine.playClick();
                    setRuleMode('pro');
                  }}
                  className="!mb-0 !shadow-none !translate-y-0"
                >
                  Mode Pro
                </GameButton>
              </div>
            </div>

            {/* MULTIPLAYER: Create / Join */}
            {mode === 'multiplayer' && !activeRoomCode && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="lobby-player-name-mp"
                    className="block text-[12px] font-mono-ledger font-semibold mb-1"
                    style={{ color: 'var(--teks-malam-redup)' }}
                  >
                    NAMA KAMU
                  </label>
                  <input
                    id="lobby-player-name-mp"
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Masukkan nama..."
                    className="w-full min-h-[44px] px-3 py-2 rounded-[3px] text-[14px] ui-focus-dark"
                    style={{
                      backgroundColor: 'var(--kertas)',
                      border: '2px solid var(--tinta)',
                      color: 'var(--tinta)',
                    }}
                  />
                </div>

                {!mpConfigured ? (
                  <div
                    className="p-3 rounded-[3px] text-[14px] flex items-center gap-2"
                    style={{
                      backgroundColor: 'var(--malam-bahaya)',
                      border: '2px solid var(--merah)',
                      color: 'var(--teks-bahaya)',
                    }}
                  >
                    <WifiOff className="w-4 h-4 shrink-0" />
                    <span>Server Main Bareng belum aktif. Pakai tab Coba Sendiri dulu.</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <GameButton
                      variant="utama"
                      size="besar"
                      theme="dark"
                      fullWidth
                      onClick={handleCreateRoom}
                    >
                      <Crown className="w-4 h-4 shrink-0" />
                      <span>BUAT ROOM BARU</span>
                    </GameButton>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        placeholder="KODE ROOM"
                        className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-[3px] font-mono-ledger text-[14px] uppercase tracking-widest ui-focus-dark"
                        style={{
                          backgroundColor: 'var(--kertas)',
                          border: '2px solid var(--tinta)',
                          color: 'var(--tinta)',
                        }}
                      />
                      <GameButton
                        variant="garis"
                        size="sedang"
                        theme="dark"
                        onClick={handleJoinRoom}
                      >
                        Masuk
                      </GameButton>
                    </div>
                  </div>
                )}

                {(mpMessage || roomError) && (
                  <div
                    className="text-[14px] rounded-[3px] px-3 py-2"
                    style={{
                      backgroundColor: 'var(--malam-bahaya)',
                      border: '2px solid var(--merah)',
                      color: 'var(--teks-bahaya)',
                    }}
                  >
                    {mpMessage ?? roomError}
                  </div>
                )}
              </div>
            )}

            {/* MULTIPLAYER: Active Room */}
            {mode === 'multiplayer' && activeRoomCode && (
              <div className="space-y-4">
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pb-3"
                  style={{ borderBottom: '1px solid var(--garis-malam)' }}
                >
                  <div>
                    <div
                      className="text-[12px] font-mono-ledger"
                      style={{ color: 'var(--teks-malam-redup)' }}
                    >
                      KODE ROOM
                    </div>
                    <div
                      className="font-mono-ledger text-[20px] font-bold tracking-[0.18em]"
                      style={{ color: 'var(--kuning)' }}
                    >
                      {activeRoomCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <GameButton
                      variant="garis"
                      size="sedang"
                      theme="dark"
                      onClick={() =>
                        copyText(activeRoomCode, () => {
                          setCopiedCode(true);
                          window.setTimeout(() => setCopiedCode(false), 1800);
                        })
                      }
                    >
                      {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedCode ? 'Disalin' : 'Salin'}</span>
                    </GameButton>
                    <GameButton
                      variant="garis"
                      size="sedang"
                      theme="dark"
                      onClick={() =>
                        copyText(getInviteLink(activeRoomCode), () => {
                          setCopiedLink(true);
                          window.setTimeout(() => setCopiedLink(false), 1800);
                        })
                      }
                    >
                      {copiedLink ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                      <span>Link</span>
                    </GameButton>
                    <GameButton
                      variant="ikon"
                      theme="dark"
                      onClick={onLeaveRoom}
                      title="Keluar Room"
                      aria-label="Keluar Room"
                    >
                      <LogOut className="w-4 h-4" style={{ color: 'var(--teks-bahaya)' }} />
                    </GameButton>
                  </div>
                </div>

                {/* 10 Seat List */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[12px] font-mono-ledger">
                    <span>
                      KURSI TERISI:{' '}
                      <strong style={{ color: 'var(--kuning)' }}>{totalSeatsFilled}/10</strong>
                    </span>
                    <span style={{ color: 'var(--teks-malam-redup)' }}>
                      {participants.length} pemain • {lobbyBots.length} bot
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {seatSlots.map((slot) => {
                      if (slot.kind === 'human') {
                        const p = slot.participant;
                        return (
                          <div
                            key={p.id}
                            className="px-3 py-2 rounded-[3px] flex items-center justify-between gap-2 text-[14px]"
                            style={{
                              border: '1px solid var(--garis-malam)',
                              borderLeft: '4px solid var(--hijau)',
                            }}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="font-mono-ledger text-[12px]"
                                style={{ color: 'var(--kuning)' }}
                              >
                                #{slot.seat}
                              </span>
                              {p.isHost && (
                                <Crown
                                  className="w-4 h-4 shrink-0"
                                  style={{ color: 'var(--kuning)' }}
                                />
                              )}
                              <span className="font-bold truncate">{p.name}</span>
                            </div>
                            {p.id === localPeerId && (
                              <span
                                className="text-[12px] font-mono-ledger font-bold shrink-0"
                                style={{ color: 'var(--kuning)' }}
                              >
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
                            className="pl-3 pr-1 py-1 rounded-[3px] flex items-center justify-between gap-2 text-[14px]"
                            style={{
                              border: '1px solid var(--garis-malam)',
                            }}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="font-mono-ledger text-[12px]"
                                style={{ color: 'var(--teks-malam-redup)' }}
                              >
                                #{slot.seat}
                              </span>
                              <Bot className="w-4 h-4 shrink-0" />
                              <span className="font-semibold truncate">{b.name}</span>
                            </div>
                            {isRoomHost ? (
                              <GameButton
                                variant="ikon"
                                theme="dark"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onRemoveLobbyBot(b.id);
                                }}
                                title="Hapus bot"
                                aria-label={`Hapus ${b.name}`}
                              >
                                <X className="w-4 h-4" />
                              </GameButton>
                            ) : (
                              <span
                                className="px-2 text-[12px] font-mono-ledger shrink-0"
                                style={{ color: 'var(--teks-malam-redup)' }}
                              >
                                Bot
                              </span>
                            )}
                          </div>
                        );
                      }

                      return (
                        <div
                          key={`empty-${slot.seat}`}
                          className="px-3 py-2 rounded-[3px] flex items-center gap-2 text-[14px]"
                          style={{
                            border: '1px dashed var(--garis-malam)',
                            color: 'var(--teks-malam-redup)',
                          }}
                        >
                          <span className="font-mono-ledger text-[12px]">#{slot.seat}</span>
                          <span>Kursi kosong</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {isRoomHost ? (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <GameButton
                        variant="garis"
                        size="sedang"
                        theme="dark"
                        disabled={totalSeatsFilled >= PLAYER_COUNT}
                        onClick={() => {
                          soundEngine.playClick();
                          onAddLobbyBot();
                        }}
                      >
                        <Plus className="w-4 h-4 shrink-0" />
                        <span>Tambah Bot</span>
                      </GameButton>
                      <GameButton
                        variant="garis"
                        size="sedang"
                        theme="dark"
                        disabled={totalSeatsFilled >= PLAYER_COUNT}
                        onClick={() => {
                          soundEngine.playClick();
                          onFillLobbyBots();
                        }}
                      >
                        <Bot className="w-4 h-4 shrink-0" />
                        <span>Isi Semua Bot</span>
                      </GameButton>
                    </div>

                    <GameButton
                      variant="utama"
                      size="besar"
                      theme="dark"
                      fullWidth
                      disabled={!canStartMultiplayer}
                      onClick={() => {
                        soundEngine.playClick();
                        onStartMultiplayerMatch({ ruleMode });
                      }}
                    >
                      <Play className="w-4 h-4 shrink-0" />
                      <span>
                        {canStartMultiplayer
                          ? 'MULAI MAIN (10 PEMAIN)'
                          : `Butuh 10 pemain dulu (${totalSeatsFilled}/10)`}
                      </span>
                    </GameButton>
                  </div>
                ) : (
                  <div
                    className="text-center text-[14px] font-mono-ledger rounded-[3px] py-3 px-2"
                    style={{
                      border: '1px solid var(--garis-malam)',
                      color: 'var(--kuning)',
                    }}
                  >
                    Menunggu Host melengkapi 10 kursi dan memulai game...
                  </div>
                )}
              </div>
            )}

            {/* SOLO MODE */}
            {mode === 'solo' && (
              <div className="grid md:grid-cols-[1fr_auto] gap-4 items-center">
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="lobby-player-name-solo"
                      className="block text-[12px] font-mono-ledger font-semibold mb-1"
                      style={{ color: 'var(--teks-malam-redup)' }}
                    >
                      NAMA KAMU
                    </label>
                    <input
                      id="lobby-player-name-solo"
                      type="text"
                      maxLength={18}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Masukkan nama..."
                      className="w-full min-h-[44px] px-3 py-2 rounded-[3px] text-[14px] ui-focus-dark"
                      style={{
                        backgroundColor: 'var(--kertas)',
                        border: '2px solid var(--tinta)',
                        color: 'var(--tinta)',
                      }}
                    />
                  </div>

                  {!lockedRole && (
                    <GameButton
                      variant="utama"
                      size="besar"
                      theme="dark"
                      fullWidth
                      onClick={() => {
                        soundEngine.playClick();
                        onStartSoloMatch({
                          humanName: playerName.trim() || 'Kamu',
                          ruleMode,
                        });
                      }}
                    >
                      <Play className="w-4 h-4 shrink-0" />
                      <span>MULAI MAIN (1 + 9 BOT)</span>
                    </GameButton>
                  )}

                  {lockedRole && (
                    <div
                      className="p-3 rounded-[3px] flex items-start gap-3"
                      style={{
                        border: '2px solid var(--kuning)',
                        backgroundColor: 'var(--malam-aktif)',
                      }}
                    >
                      <RoleEmblem roleId={lockedRole.id} className="w-10 h-10 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[16px] font-bold truncate">{lockedRole.name}</div>
                        <div
                          className="text-[12px] font-mono-ledger font-semibold truncate"
                          style={{ color: 'var(--kuning)' }}
                        >
                          {lockedRole.abilityName}
                        </div>
                        <p className="text-[14px] leading-snug mt-1">{lockedRole.summary}</p>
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

            {/* Dev role picker in solo mode */}
            {mode === 'solo' && (
              <div
                className="pt-3 text-center space-y-2"
                style={{ borderTop: '1px solid var(--garis-malam)' }}
              >
                <GameButton
                  variant="garis"
                  size="sedang"
                  theme="dark"
                  onClick={() => setDevOpen((v) => !v)}
                >
                  <Wrench className="w-4 h-4 shrink-0" />
                  <span>Dev: Pilih Peran</span>
                </GameButton>

                {devOpen && (
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    {activeRoleIds.map((rid) => {
                      const r = ROLES[rid];
                      return (
                        <GameButton
                          key={rid}
                          variant="garis"
                          size="sedang"
                          theme="dark"
                          onClick={() => {
                            soundEngine.playClick();
                            onStartSoloMatch({
                              humanName: playerName.trim() || 'Kamu',
                              humanRoleId: rid,
                              ruleMode,
                            });
                          }}
                        >
                          <RoleEmblem roleId={rid} className="w-4 h-4 shrink-0" />
                          <span>{r.shortName}</span>
                        </GameButton>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
