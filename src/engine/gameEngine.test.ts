import { describe, expect, it } from 'vitest';
import { FRAUD_SCHEMES } from '../data/fraudSchemes';
import { ROLES } from '../data/roles';
import { personalizeGameState } from '../services/multiplayer';
import {
  applyHrdSidak,
  degradeOpinion,
  initMatch,
  initMultiplayerMatch,
  resolveNight,
  resolveNightMulti,
  resolveVote,
  resolveVoteMulti,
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

  it('initializes Multiplayer match with 2 humans + 5 Smart Bot AI fill and preserves privacy', () => {
    const state = initMultiplayerMatch({
      roomCode: 'AUD482',
      participants: [
        { id: 'peer-host', name: 'Darwin' },
        { id: 'peer-friend', name: 'Raka' },
      ],
      localPeerId: 'peer-host',
      expansionEnabled: false,
      rng: fixedRng,
    });

    expect(state.isMultiplayer).toBe(true);
    expect(state.roomCode).toBe('AUD482');
    expect(state.players).toHaveLength(7);
    expect(state.players.filter((p) => p.isHuman)).toHaveLength(2);
    expect(state.players.filter((p) => !p.isHuman)).toHaveLength(5);

    const friendView = personalizeGameState(state, 'peer-friend');
    const friendPlayer = state.players.find((p) => p.peerId === 'peer-friend')!;
    expect(friendView.humanPlayerId).toBe(friendPlayer.id);

    // Resolve night with 2 human submissions
    const hostPlayer = state.players.find((p) => p.peerId === 'peer-host')!;
    const morning = resolveNightMulti(
      state,
      {
        [hostPlayer.id]: {
          actorId: hostPlayer.id,
          roleId: hostPlayer.roleId,
          targetId: friendPlayer.id,
          fraudSchemeId: hostPlayer.roleId === 'dalang_fraud' ? 'bon_bodong' : undefined,
        },
        [friendPlayer.id]: {
          actorId: friendPlayer.id,
          roleId: friendPlayer.roleId,
          targetId: hostPlayer.id,
          fraudSchemeId: friendPlayer.roleId === 'dalang_fraud' ? 'bon_bodong' : undefined,
        },
      },
      fixedRng
    );

    expect(morning.phase).toBe('MORNING');
    const hostPrivate = morning.stream.filter(
      (s) => s.isPrivate && s.recipientId === hostPlayer.id
    );
    const friendPrivate = morning.stream.filter(
      (s) => s.isPrivate && s.recipientId === friendPlayer.id
    );
    expect(hostPrivate.length).toBeGreaterThanOrEqual(2);
    expect(friendPrivate.length).toBeGreaterThanOrEqual(2);

    // Resolve vote with 2 human votes
    const afterVote = resolveVoteMulti(
      { ...morning, phase: 'VOTE' },
      { [hostPlayer.id]: 'ABSTAIN', [friendPlayer.id]: 'ABSTAIN' },
      null,
      fixedRng
    );
    expect(afterVote.lastVoteTally).not.toBeNull();
  });

  it('is idempotent when resolveNight() / resolveNightMulti() are called twice in a row', () => {
    const solo = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'dalang_fraud',
      rng: fixedRng,
    });
    const once = resolveNight(
      solo,
      {
        actorId: solo.humanPlayerId,
        roleId: 'dalang_fraud',
        fraudSchemeId: 'vendor_fiktif',
      },
      fixedRng
    );
    const twice = resolveNight(
      once,
      {
        actorId: solo.humanPlayerId,
        roleId: 'dalang_fraud',
        fraudSchemeId: 'karyawan_hantu',
      },
      fixedRng
    );

    expect(once.phase).toBe('MORNING');
    expect(twice).toBe(once);
    expect(twice.cash).toBe(once.cash);
    expect(twice.stream.filter((s) => s.kind === 'MEMO')).toHaveLength(1);
    expect(twice.matchLog.filter((e) => e.phase === 'MALAM')).toHaveLength(1);

    const mp = initMultiplayerMatch({
      roomCode: 'AUD482',
      participants: [
        { id: 'peer-host', name: 'Darwin' },
        { id: 'peer-friend', name: 'Raka' },
      ],
      localPeerId: 'peer-host',
      rng: fixedRng,
    });
    const mpOnce = resolveNightMulti(mp, {}, fixedRng);
    const mpTwice = resolveNightMulti(mpOnce, {}, fixedRng);
    expect(mpTwice).toBe(mpOnce);
    expect(mpTwice.cash).toBe(mpOnce.cash);
    expect(mpTwice.stream.filter((s) => s.kind === 'MEMO')).toHaveLength(1);
  });

  it('is idempotent when resolveVote() / resolveVoteMulti() are called twice in a row', () => {
    const solo = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'auditor_internal',
      rng: fixedRng,
    });
    const morning = resolveNight(solo, null, fixedRng);
    const voteState = { ...morning, phase: 'VOTE' as const };
    const once = resolveVote(voteState, 'ABSTAIN', null, fixedRng);
    const twice = resolveVote(once, 'ABSTAIN', null, fixedRng);

    expect(once.lastVoteTally).not.toBeNull();
    expect(twice).toBe(once);
    expect(twice.opinion).toBe(once.opinion);
    expect(twice.stream.filter((s) => s.kind === 'VOTE_RESULT')).toHaveLength(
      once.stream.filter((s) => s.kind === 'VOTE_RESULT').length
    );

    const mp = initMultiplayerMatch({
      roomCode: 'AUD482',
      participants: [
        { id: 'peer-host', name: 'Darwin' },
        { id: 'peer-friend', name: 'Raka' },
      ],
      localPeerId: 'peer-host',
      rng: fixedRng,
    });
    const mpMorning = resolveNightMulti(mp, {}, fixedRng);
    const mpVote = { ...mpMorning, phase: 'VOTE' as const };
    const mpOnce = resolveVoteMulti(mpVote, {}, null, fixedRng);
    const mpTwice = resolveVoteMulti(mpOnce, {}, null, fixedRng);
    expect(mpTwice).toBe(mpOnce);
    expect(mpTwice.opinion).toBe(mpOnce.opinion);
  });

  it('fires ZERO players when voting ends in a tie (2-way tie)', () => {
    // 7-player multiplayer match with all 7 humans so we control every single vote deterministically
    const participants = Array.from({ length: 7 }, (_, i) => ({
      id: `peer-${i + 1}`,
      name: `Pemain ${i + 1}`,
    }));
    const state = initMultiplayerMatch({
      roomCode: 'TIE123',
      participants,
      localPeerId: 'peer-1',
      expansionEnabled: false,
      rng: fixedRng,
    });
    const morning = resolveNightMulti(state, {}, fixedRng);
    const voteState = { ...morning, phase: 'VOTE' as const };

    const [p1, p2, p3, p4, p5, p6, p7] = voteState.players;
    // 3 votes for p1, 3 votes for p2, 1 abstain -> exact 2-way tie!
    const afterVote = resolveVoteMulti(
      voteState,
      {
        [p1.id]: p2.id,
        [p2.id]: p1.id,
        [p3.id]: p1.id,
        [p4.id]: p1.id,
        [p5.id]: p2.id,
        [p6.id]: p2.id,
        [p7.id]: 'ABSTAIN',
      },
      null,
      fixedRng
    );

    expect(afterVote.lastVoteTally?.isTie).toBe(true);
    expect(afterVote.lastVoteTally?.eliminatedPlayerId).toBeNull();
    expect(afterVote.players.every((p) => p.isAlive)).toBe(true);
    const verdict = afterVote.stream.find((s) => s.kind === 'VOTE_RESULT');
    expect(verdict?.body).toContain('VOTING SEIMBANG — TIDAK ADA YANG DI-PHK');
  });
});
