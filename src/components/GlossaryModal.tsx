import React, { useMemo, useState } from 'react';
import { BookOpen, FileWarning, Search, Shield, X } from 'lucide-react';
import { FRAUD_SCHEME_LIST } from '../data/fraudSchemes';
import { AUDIT_GLOSSARY } from '../data/glossary';
import { ROLES } from '../data/roles';
import { GameButton } from './GameButton';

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'var(--scrim)' }}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] rounded-[3px] flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--panel-malam)',
          border: '2px solid var(--garis-malam)',
          color: 'var(--teks-malam)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-2 gap-2"
          style={{ borderBottom: '2px solid var(--garis-malam)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--kuning)' }} />
            <h2 className="font-bold text-[16px] tracking-wide truncate">
              KAMUS AUDIT — SILUMAN AKUNTAN
            </h2>
          </div>
          <GameButton
            variant="ikon"
            theme="dark"
            onClick={onClose}
            aria-label="Tutup Glosarium"
          >
            <X className="w-4 h-4" />
          </GameButton>
        </div>

        {/* Search + Folder Tabs */}
        <div className="px-4 pt-3 space-y-3" style={{ borderBottom: '2px solid var(--garis-malam)' }}>
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--tinta-redup)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari peran, modus, atau istilah audit..."
              className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-[3px] text-[14px] ui-focus-dark"
              style={{
                backgroundColor: 'var(--kertas)',
                border: '2px solid var(--tinta)',
                color: 'var(--tinta)',
              }}
            />
          </div>

          <div className="grid grid-cols-3 gap-1">
            <GameButton
              variant="tab"
              size="sedang"
              theme="dark"
              active={tab === 'roles'}
              onClick={() => setTab('roles')}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>Peran</span>
            </GameButton>
            <GameButton
              variant="tab"
              size="sedang"
              theme="dark"
              active={tab === 'fraud'}
              onClick={() => setTab('fraud')}
            >
              <FileWarning className="w-4 h-4 shrink-0" />
              <span>Modus</span>
            </GameButton>
            <GameButton
              variant="tab"
              size="sedang"
              theme="dark"
              active={tab === 'terms'}
              onClick={() => setTab('terms')}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Istilah</span>
            </GameButton>
          </div>
        </div>

        {/* Ruled Ledger Content */}
        <div className="flex-1 min-h-0 overflow-y-auto ledger-scroll">
          {tab === 'roles' &&
            filteredRoles.map((r) => (
              <div
                key={r.id}
                className="px-4 py-3 space-y-1"
                style={{ borderBottom: '1px solid var(--garis-malam)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[16px]">{r.name}</span>
                  <span
                    className="font-mono-ledger text-[12px] font-bold px-2 py-0.5 rounded-[3px]"
                    style={{
                      border: '1px solid var(--garis-malam)',
                      color: r.faction === 'HITAM' ? 'var(--teks-bahaya)' : 'var(--kuning)',
                    }}
                  >
                    {r.faction}
                  </span>
                </div>
                <div
                  className="text-[12px] font-mono-ledger font-semibold"
                  style={{ color: 'var(--kuning)' }}
                >
                  {r.abilityName}
                </div>
                <p className="text-[14px] leading-snug">{r.details}</p>
              </div>
            ))}

          {tab === 'fraud' &&
            filteredSchemes.map((s) => (
              <div
                key={s.id}
                className="px-4 py-3 space-y-1"
                style={{ borderBottom: '1px solid var(--garis-malam)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[16px]">{s.name}</span>
                  <span
                    className="font-mono-ledger text-[14px] font-bold"
                    style={{ color: 'var(--teks-bahaya)' }}
                  >
                    -Rp {s.cashLoss} Jt
                  </span>
                </div>
                <div
                  className="text-[12px] font-mono-ledger"
                  style={{ color: 'var(--kuning)' }}
                >
                  Pos: {s.expensePost} • Rantai: {s.divisionChain.join(' → ')}
                </div>
                <p className="text-[14px] leading-snug">{s.headline}</p>
              </div>
            ))}

          {tab === 'terms' &&
            filteredTerms.map((t) => (
              <div
                key={t.term}
                className="px-4 py-3 space-y-1"
                style={{ borderBottom: '1px solid var(--garis-malam)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[16px]">{t.term}</span>
                  <span
                    className="font-mono-ledger text-[12px]"
                    style={{ color: 'var(--kuning)' }}
                  >
                    {t.category}
                  </span>
                </div>
                <p className="text-[14px] leading-snug">{t.definition}</p>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
