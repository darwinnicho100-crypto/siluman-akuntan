import { describe, expect, it } from 'vitest';
import { FRAUD_SCHEMES } from '../data/fraudSchemes';
import { ROLES } from '../data/roles';
import {
  applyHrdSidak,
  degradeOpinion,
  initMatch,
  resolveNight,
  resolveVote,
} from './gameEngine';

const fixedRng = () => 0.1;

describe('Siluman Akuntan — Core Game Engine', () => {
  it('initializes a 7-player standard match with Rp 1.000 Jt and WTP opinion', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'auditor_internal',
      expansionEnabled: false,
      rng: fixedRng,
    });

    expect(state.players).toHaveLength(7);
    expect(state.cash).toBe(1000);
    expect(state.opinion).toBe('WTP');
    expect(state.phase).toBe('NIGHT');
    expect(state.day).toBe(1);
    const human = state.players.find((p) => p.isHuman)!;
    expect(human.roleId).toBe('auditor_internal');

    // Verify exact 5 Putih + 2 Hitam
    const putih = state.players.filter((p) => ROLES[p.roleId].faction === 'PUTIH');
    const hitam = state.players.filter((p) => ROLES[p.roleId].faction === 'HITAM');
    expect(putih).toHaveLength(5);
    expect(hitam).toHaveLength(2);
  });

  it('initializes a 10-player expansion match with all 3 expansion roles', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'konsultan_eksternal',
      expansionEnabled: true,
      playerCount: 10,
      rng: fixedRng,
    });

    expect(state.players).toHaveLength(10);
    const roleIds = new Set(state.players.map((p) => p.roleId));
    expect(roleIds.has('makelar_faktur')).toBe(true);
    expect(roleIds.has('konsultan_eksternal')).toBe(true);
    expect(roleIds.has('petugas_pajak_independen')).toBe(true);
  });

  it('deducts exact cash and produces 3-Division Chain on resolveNight', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'dalang_fraud',
      rng: fixedRng,
    });

    const morning = resolveNight(
      state,
      {
        actorId: state.humanPlayerId,
        roleId: 'dalang_fraud',
        fraudSchemeId: 'vendor_fiktif',
      },
      fixedRng
    );

    expect(morning.phase).toBe('MORNING');
    expect(morning.cash).toBe(1000 - FRAUD_SCHEMES.vendor_fiktif.cashLoss);
    expect(morning.currentMemo?.scheme.id).toBe('vendor_fiktif');
    expect(morning.currentMemo?.divisionChain).toEqual(['Gudang', 'Pajak', 'Kasir']);
  });

  it('blocks Stempel Palsu when Kasir Utama applies Cut-Off to the same target', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'kasir_utama',
      rng: fixedRng,
    });

    // Find the first White Team bot (deterministic target for pemalsu_ttd with fixedRng = 0.1)
    const pemalsu = state.players.find((p) => p.roleId === 'pemalsu_ttd')!;
    const whiteOthers = state.players.filter(
      (p) => p.isAlive && p.id !== pemalsu.id && ROLES[p.roleId].faction === 'PUTIH'
    );
    const expectedFramedTarget = whiteOthers[Math.floor(fixedRng() * whiteOthers.length)];

    const morning = resolveNight(
      state,
      {
        actorId: state.humanPlayerId,
        roleId: 'kasir_utama',
        targetId: expectedFramedTarget.id,
      },
      fixedRng
    );

    expect(morning.currentMemo?.wasBlockedByCutoff).toBe(true);
    const targetAfter = morning.players.find((p) => p.id === expectedFramedTarget.id)!;
    expect(targetAfter.isProtectedTonight).toBe(true);
    expect(targetAfter.isFramedTonight).toBe(false);
  });

  it('degrades Audit Opinion in exact order WTP -> WDP -> WDP- -> PAILIT', () => {
    expect(degradeOpinion('WTP')).toBe('WDP');
    expect(degradeOpinion('WDP')).toBe('WDP-');
    expect(degradeOpinion('WDP-')).toBe('PAILIT');
    expect(degradeOpinion('PAILIT')).toBe('PAILIT');
  });

  it('allows HRD Sidak Absensi once per game during DAY phase', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'hrd_kepatuhan',
      rng: fixedRng,
    });
    const dalang = state.players.find((p) => p.roleId === 'dalang_fraud')!;
    const dayState = { ...state, phase: 'DAY' as const };

    const afterSidak = applyHrdSidak(dayState, dalang.id);
    expect(afterSidak.hrdSidakUsed).toBe(true);
    const reveal = afterSidak.stream.find((s) => s.kind === 'SIDAK_REVEAL');
    expect(reveal).toBeDefined();
    expect(reveal?.body).toContain('TERDETEKSI AKSES MALAM MENCURIGAKAN');

    // Second call should be a no-op
    const secondTry = applyHrdSidak(afterSidak, dalang.id);
    expect(secondTry.stream).toHaveLength(afterSidak.stream.length);
  });

  it('triggers Konsultan Eksternal solo win when voted out', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'konsultan_eksternal',
      expansionEnabled: true,
      playerCount: 10,
      rng: fixedRng,
    });

    // Give all bots high suspicion on human (Konsultan Eksternal)
    const highSusp: typeof state.botSuspicion = {};
    for (const [botId, map] of Object.entries(state.botSuspicion)) {
      highSusp[botId] = { ...map, [state.humanPlayerId]: 50 };
    }
    const voteState = { ...state, phase: 'VOTE' as const, botSuspicion: highSusp };

    const afterVote = resolveVote(voteState, 'ABSTAIN', state.humanPlayerId, fixedRng);
    expect(afterVote.phase).toBe('GAME_OVER');
    expect(afterVote.winner?.faction).toBe('SOLO_KONSULTAN');
  });

  it('triggers Tim Hitam win when cash reaches Rp 0 Jt', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'dalang_fraud',
      rng: fixedRng,
    });
    const lowCashState = { ...state, cash: 200 };
    const afterNight = resolveNight(
      lowCashState,
      {
        actorId: state.humanPlayerId,
        roleId: 'dalang_fraud',
        fraudSchemeId: 'vendor_fiktif',
      },
      fixedRng
    );

    expect(afterNight.cash).toBe(0);
    expect(afterNight.phase).toBe('GAME_OVER');
    expect(afterNight.winner?.faction).toBe('HITAM');
  });
});
