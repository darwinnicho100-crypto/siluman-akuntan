import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Eye,
  FastForward,
  Gavel,
  Moon,
  Send,
  ShieldAlert,
  UserX,
} from 'lucide-react';
import { FRAUD_SCHEME_LIST } from '../data/fraudSchemes';
import { ROLES } from '../data/roles';
import { FraudSchemeId, GameState } from '../types/game';
import { soundEngine } from '../utils/sound';

interface ActionDockProps {
  state: GameState;
  isMultiplayer: boolean;
  isHost: boolean;
  hasSubmittedPhaseAction: boolean;
  phaseProgress: { submitted: number; total: number } | null;
  selectedFraudSchemeId: FraudSchemeId | null;
  onSelectFraudScheme: (id: FraudSchemeId) => void;
  onSubmitNightAction: () => void;
  onForceResolveNight: () => void;
  onProceedToDay: () => void;
  onSendChat: (text: string) => void;
  onUseHrdSidak: () => void;
  onProceedToVote: () => void;
  onSubmitVote: (abstain: boolean) => void;
  onForceResolveVote: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  state,
  isMultiplayer,
  isHost,
  hasSubmittedPhaseAction,
  phaseProgress,
  selectedFraudSchemeId,
  onSelectFraudScheme,
  onSubmitNightAction,
  onForceResolveNight,
  onProceedToDay,
  onSendChat,
  onUseHrdSidak,
  onProceedToVote,
  onSubmitVote,
  onForceResolveVote,
}) => {
  const [chatInput, setChatInput] = useState('');
  const human = state.players.find((p) => p.id === state.humanPlayerId)!;
  const role = ROLES[human.roleId];
  const selectedTarget = state.players.find((p) => p.id === state.selectedTargetId);
  const canControlPhase = !isMultiplayer || isHost;

  if (!human.isAlive && state.phase !== 'GAME_OVER') {
    return (
      <footer className="shrink-0 bg-[#11151c] border-t border-[#242e3f] p-3 flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-mono-ledger text-red-400">
          Kamu sudah DI-PHK. Kamu hanya bisa memantau jalannya sidang.
        </span>
        {canControlPhase && state.phase === 'NIGHT' && (
          <button
            type="button"
            onClick={isMultiplayer ? onForceResolveNight : onSubmitNightAction}
            className="px-3 py-2 rounded bg-slate-700 hover:bg-slate-600 text-xs font-bold text-white cursor-pointer"
          >
            {isMultiplayer ? 'Paksa Selesaikan Malam' : 'Lanjutkan Malam'}
          </button>
        )}
        {canControlPhase && state.phase === 'MORNING' && (
          <button
            type="button"
            onClick={onProceedToDay}
            className="px-3 py-2 rounded bg-amber-600 hover:bg-amber-500 text-xs font-bold text-slate-950 cursor-pointer"
          >
            Lanjut Debat
          </button>
        )}
        {canControlPhase && state.phase === 'DAY' && (
          <button
            type="button"
            onClick={onProceedToVote}
            className="px-3 py-2 rounded bg-amber-600 hover:bg-amber-500 text-xs font-bold text-slate-950 cursor-pointer"
          >
            Buka Voting
          </button>
        )}
        {canControlPhase && state.phase === 'VOTE' && (
          <button
            type="button"
            onClick={isMultiplayer ? onForceResolveVote : () => onSubmitVote(true)}
            className="px-3 py-2 rounded bg-red-700 hover:bg-red-600 text-xs font-bold text-white cursor-pointer"
          >
            {isMultiplayer ? 'Paksa Hitung Suara' : 'Lihat Hasil Voting'}
          </button>
        )}
      </footer>
    );
  }

  if (state.phase === 'NIGHT') {
    if (isMultiplayer && hasSubmittedPhaseAction) {
      return (
        <footer className="shrink-0 bg-[#11151c] border-t border-[#242e3f] p-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-mono-ledger text-amber-300">
            <Clock className="w-4 h-4 animate-pulse" />
            <span>
              Aksi malam terkunci! Menunggu pemain lain
              {phaseProgress ? ` (${phaseProgress.submitted}/${phaseProgress.total} pemain)` : '...'}
            </span>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={onForceResolveNight}
              className="px-3 py-1.5 rounded bg-[#1d2533] hover:bg-[#273245] border border-[#334155] text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-amber-400" />
              <span>Paksa Lanjut</span>
            </button>
          )}
        </footer>
      );
    }

    if (role.choosesFraudScheme) {
      return (
        <footer className="shrink-0 bg-[#11151c] border-t border-[#242e3f] p-2.5 sm:p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono-ledger text-red-400 font-bold flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5" />
              JURNAL SILUMAN — Pilih 1 Skema Fraud:
            </span>
            {isMultiplayer && phaseProgress && (
              <span className="text-[10px] font-mono-ledger text-slate-400">
                Siap: {phaseProgress.submitted}/{phaseProgress.total}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
            {FRAUD_SCHEME_LIST.map((s) => {
              const active = selectedFraudSchemeId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectFraudScheme(s.id);
                  }}
                  className={`p-2 rounded border text-left transition cursor-pointer ${
                    active
                      ? 'bg-red-950/60 border-red-500 text-red-100'
                      : 'bg-[#161c26] border-[#263042] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-[11px] font-bold leading-tight truncate">{s.name}</div>
                  <div className="text-[10px] font-mono-ledger text-red-400">
                    -Rp {s.cashLoss} Jt
                  </div>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={!selectedFraudSchemeId}
            onClick={onSubmitNightAction}
            className="w-full py-2 rounded bg-red-700 hover:bg-red-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-xs sm:text-sm tracking-wide cursor-pointer transition"
          >
            {selectedFraudSchemeId
              ? 'KUNCI SKEMA FRAUD MALAM INI'
              : 'PILIH 1 SKEMA FRAUD DI ATAS'}
          </button>
        </footer>
      );
    }

    return (
      <footer className="shrink-0 bg-[#11151c] border-t border-[#242e3f] p-2.5 sm:p-3 space-y-2">
        <div className="text-xs text-slate-300 flex items-center justify-between gap-2">
          <span className="truncate">
            <strong className="text-amber-400 font-mono-ledger">{role.abilityName}:</strong>{' '}
            {role.nightPrompt}
          </span>
          {isMultiplayer && phaseProgress && (
            <span className="text-[10px] font-mono-ledger text-slate-400 shrink-0">
              Siap: {phaseProgress.submitted}/{phaseProgress.total}
            </span>
          )}
        </div>
        <button
          type="button"
          disabled={!selectedTarget}
          onClick={onSubmitNightAction}
          className="w-full py-2.5 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <Moon className="w-4 h-4" />
          <span>
            {selectedTarget
              ? `JALANKAN ${role.abilityName.toUpperCase()} PADA ${selectedTarget.name.toUpperCase()}`
              : 'TAP 1 KARTU PEGAWAI DI ATAS UNTUK MEMILIH TARGET'}
          </span>
        </button>
      </footer>
    );
  }

  if (state.phase === 'MORNING') {
    if (!canControlPhase) {
      return (
        <footer className="shrink-0 bg-[#11151c] border-t border-[#242e3f] p-3 text-center text-xs font-mono-ledger text-amber-300">
          Baca Memo Audit Pagi &amp; Laporan Rahasiamu. Menunggu Host membuka Debat Siang...
        </footer>
      );
    }
    return (
      <footer className="shrink-0 bg-[#11151c] border-t border-[#242e3f] p-3">
        <button
          type="button"
          onClick={onProceedToDay}
          className="w-full py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <span>MASUK RUANG REKONSILIASI &amp; DEBAT SIANG</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </footer>
    );
  }

  if (state.phase === 'DAY') {
    const chain = state.currentMemo?.divisionChain.join(', ') ?? '3 Divisi';
    const handleSend = (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatInput.trim()) return;
      onSendChat(chatInput.trim());
      setChatInput('');
    };

    const quickAlibi = () => {
      onSendChat(
        `Alibi bagianku bersih. Mari fokus cocokkan kronologi pada rantai ${chain} sebelum voting.`
      );
    };

    const quickAccuse = () => {
      if (selectedTarget) {
        onSendChat(
          `Aku mencurigai ${selectedTarget.name}! Tolong jelaskan posisi dan alibimu terkait kasus pagi ini.`
        );
      } else {
        onSendChat(
          `Ada yang menyembunyikan sesuatu di rantai ${chain}. Siapa yang tidak punya bukti kuat?`
        );
      }
    };

    const quickWarn = () => {
      onSendChat(
        'Waspada Stempel Palsu! Jangan langsung auto-vote satu nama tanpa mencocokkan laporan divisi lain.'
      );
    };

    const canSidak =
      human.roleId === 'hrd_kepatuhan' && !state.hrdSidakUsed && Boolean(selectedTarget);

    return (
      <footer className="shrink-0 bg-[#11151c] border-t border-[#242e3f] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={quickAlibi}
            className="px-2 py-1 rounded bg-[#1a222e] hover:bg-[#242f40] border border-[#2c384d] text-[11px] text-emerald-300 font-medium cursor-pointer"
          >
            Klaim Alibi
          </button>
          <button
            type="button"
            onClick={quickAccuse}
            className="px-2 py-1 rounded bg-[#1a222e] hover:bg-[#242f40] border border-[#2c384d] text-[11px] text-red-300 font-medium cursor-pointer"
          >
            {selectedTarget ? `Tuduh ${selectedTarget.name}` : 'Tuduh Target'}
          </button>
          <button
            type="button"
            onClick={quickWarn}
            className="px-2 py-1 rounded bg-[#1a222e] hover:bg-[#242f40] border border-[#2c384d] text-[11px] text-amber-300 font-medium flex items-center gap-1 cursor-pointer"
          >
            <ShieldAlert className="w-3 h-3" />
            <span>Waspada Pemalsuan</span>
          </button>

          {human.roleId === 'hrd_kepatuhan' && !state.hrdSidakUsed && (
            <button
              type="button"
              disabled={!canSidak}
              onClick={onUseHrdSidak}
              className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              title="Tap 1 pegawai di atas lalu klik untuk membuka log aksesnya ke seluruh sidang (1x)"
            >
              <Eye className="w-3 h-3" />
              <span>
                {selectedTarget ? `Sidak ${selectedTarget.name}` : 'Sidak Absensi (Pilih Target)'}
              </span>
            </button>
          )}

          {canControlPhase ? (
            <button
              type="button"
              onClick={onProceedToVote}
              className="ml-auto px-2.5 py-1 rounded bg-red-700 hover:bg-red-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Gavel className="w-3 h-3" />
              <span>{isMultiplayer ? 'Buka Sidang Voting' : 'Lanjut ke Voting'}</span>
            </button>
          ) : (
            <span className="ml-auto text-[10px] font-mono-ledger text-slate-400">
              Host akan membuka Voting
            </span>
          )}
        </div>

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Ketik argumen audit atau sanggahan alibi..."
            className="flex-1 px-3 py-2 rounded bg-[#0e1116] border border-[#2a3446] text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kirim</span>
          </button>
        </form>
      </footer>
    );
  }

  // VOTE phase
  if (isMultiplayer && hasSubmittedPhaseAction) {
    return (
      <footer className="shrink-0 bg-[#11151c] border-t border-[#242e3f] p-3 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-mono-ledger text-amber-300">
          <Clock className="w-4 h-4 animate-pulse" />
          <span>
            Suaramu sudah masuk! Menunggu pemain lain
            {phaseProgress ? ` (${phaseProgress.submitted}/${phaseProgress.total} suara)` : '...'}
          </span>
        </div>
        {isHost && (
          <button
            type="button"
            onClick={onForceResolveVote}
            className="px-3 py-1.5 rounded bg-red-700 hover:bg-red-600 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Paksa Hitung Suara</span>
          </button>
        )}
      </footer>
    );
  }

  return (
    <footer className="shrink-0 bg-[#11151c] border-t border-[#242e3f] p-2.5 sm:p-3 space-y-2">
      <div className="text-xs text-slate-300 font-mono-ledger flex items-center justify-between">
        <span>SIDANG OPNAME — Pilih 1 tersangka untuk DI-PHK atau Abstain:</span>
        {isMultiplayer && phaseProgress && (
          <span className="text-[10px] text-amber-300">
            Suara: {phaseProgress.submitted}/{phaseProgress.total}
          </span>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={!selectedTarget}
          onClick={() => onSubmitVote(false)}
          className="col-span-2 py-2.5 rounded bg-red-700 hover:bg-red-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <UserX className="w-4 h-4" />
          <span>
            {selectedTarget
              ? `VOTE PHK: ${selectedTarget.name.toUpperCase()}`
              : 'TAP 1 PEGAWAI DI ATAS'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onSubmitVote(true)}
          className="py-2.5 rounded bg-[#1d2533] hover:bg-[#273245] border border-[#334155] text-slate-200 font-bold text-xs sm:text-sm cursor-pointer transition"
        >
          ABSTAIN
        </button>
      </div>
    </footer>
  );
};
