import React, { useMemo, useState } from 'react';
import { BookOpen, FileWarning, Search, Shield, X } from 'lucide-react';
import { FRAUD_SCHEME_LIST } from '../data/fraudSchemes';
import { AUDIT_GLOSSARY } from '../data/glossary';
import { ROLES } from '../data/roles';

interface GlossaryModalProps {
  open: boolean;
  onClose: () => void;
}

type TabKey = 'roles' | 'fraud' | 'terms';

export const GlossaryModal: React.FC<GlossaryModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<TabKey>('roles');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const filteredRoles = useMemo(() => {
    const all = Object.values(ROLES);
    if (!q) return all;
    return all.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.abilityName.toLowerCase().includes(q) ||
        r.details.toLowerCase().includes(q) ||
        r.faction.toLowerCase().includes(q)
    );
  }, [q]);

  const filteredSchemes = useMemo(() => {
    if (!q) return FRAUD_SCHEME_LIST;
    return FRAUD_SCHEME_LIST.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        s.expensePost.toLowerCase().includes(q) ||
        s.divisionChain.some((d) => d.toLowerCase().includes(q))
    );
  }, [q]);

  const filteredTerms = useMemo(() => {
    if (!q) return AUDIT_GLOSSARY;
    return AUDIT_GLOSSARY.filter(
      (t) =>
        t.term.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.definition.toLowerCase().includes(q)
    );
  }, [q]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-2xl max-h-[88dvh] bg-[#151a22] border border-[#2a3446] rounded-lg shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#263042] bg-[#11151c]">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-500" />
            <h2 className="font-bold text-sm sm:text-base tracking-wide">
              INDEX &amp; GLOSARIUM — SILUMAN AKUNTAN
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Tutup Glosarium"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-[#263042] space-y-2.5 bg-[#131820]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari role, skill, skema fraud, atau istilah audit..."
              className="w-full pl-9 pr-3 py-2 bg-[#0e1116] border border-[#2a3446] rounded text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setTab('roles')}
              className={`px-2 py-1.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                tab === 'roles'
                  ? 'bg-amber-600 text-slate-950'
                  : 'bg-[#1b222e] text-slate-300 hover:bg-[#232c3b]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Role &amp; Ability</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('fraud')}
              className={`px-2 py-1.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                tab === 'fraud'
                  ? 'bg-amber-600 text-slate-950'
                  : 'bg-[#1b222e] text-slate-300 hover:bg-[#232c3b]'
              }`}
            >
              <FileWarning className="w-3.5 h-3.5" />
              <span>5 Skema Fraud</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('terms')}
              className={`px-2 py-1.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                tab === 'terms'
                  ? 'bg-amber-600 text-slate-950'
                  : 'bg-[#1b222e] text-slate-300 hover:bg-[#232c3b]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Istilah Audit</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto ledger-scroll p-4 space-y-2.5">
          {tab === 'roles' &&
            filteredRoles.map((role) => (
              <div
                key={role.id}
                className="p-3 rounded bg-[#10141b] border border-[#242e3f] space-y-1"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-100">{role.name}</span>
                    {role.isExpansion && (
                      <span className="text-[10px] font-mono-ledger px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        EKSPANSI 8–10
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-mono-ledger font-bold px-2 py-0.5 rounded border ${
                      role.faction === 'PUTIH'
                        ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/70'
                        : role.faction === 'HITAM'
                        ? 'bg-red-950/60 text-red-300 border-red-800/70'
                        : 'bg-violet-950/60 text-violet-300 border-violet-800/70'
                    }`}
                  >
                    {role.faction === 'PUTIH'
                      ? 'TIM PUTIH'
                      : role.faction === 'HITAM'
                      ? 'SINDIKAT GELAP'
                      : 'NETRAL SOLO'}
                  </span>
                </div>
                <div className="text-xs font-mono-ledger text-amber-400">
                  Ability: {role.abilityName}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{role.details}</p>
              </div>
            ))}

          {tab === 'fraud' &&
            filteredSchemes.map((s, idx) => (
              <div
                key={s.id}
                className="p-3 rounded bg-[#10141b] border border-[#242e3f] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-sm text-slate-100">
                    {idx + 1}. {s.name}{' '}
                    <span className="text-xs font-normal text-slate-400">({s.englishName})</span>
                  </span>
                  <span className="text-xs font-mono-ledger font-bold text-red-400">
                    Kas -Rp {s.cashLoss} Jt
                  </span>
                </div>
                <div className="text-xs text-slate-300">
                  <span className="text-slate-400">Pos Pengeluaran:</span> {s.expensePost}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <span className="text-[11px] text-slate-400 font-mono-ledger">
                    Rantai 3 Divisi:
                  </span>
                  {s.divisionChain.map((div) => (
                    <span
                      key={div}
                      className="text-[11px] font-mono-ledger px-1.5 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-800/60"
                    >
                      {div}
                    </span>
                  ))}
                </div>
              </div>
            ))}

          {tab === 'terms' &&
            filteredTerms.map((item) => (
              <div
                key={item.term}
                className="p-3 rounded bg-[#10141b] border border-[#242e3f] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-amber-300">{item.term}</span>
                  <span className="text-[10px] font-mono-ledger text-slate-400 uppercase">
                    {item.category}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{item.definition}</p>
              </div>
            ))}

          {((tab === 'roles' && filteredRoles.length === 0) ||
            (tab === 'fraud' && filteredSchemes.length === 0) ||
            (tab === 'terms' && filteredTerms.length === 0)) && (
            <div className="text-center py-8 text-xs text-slate-500">
              Tidak ada entri yang cocok dengan "{query}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
