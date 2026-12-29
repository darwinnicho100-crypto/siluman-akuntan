import { isMentioningPlayer } from '../utils/mentions';
import { getActiveRoleIds } from '../data/roles';
import { describe, expect, it } from 'vitest';
import { GameState } from '../types/game';
import { FRAUD_SCHEMES } from '../data/fraudSchemes';
import { ROLES } from '../data/roles';
import { personalizeGameState } from '../services/multiplayer';
import { chooseBotHrdSkorsingTarget, generateBotDayMessages } from './botAI';
import {
  applyHrdSkorsing,
  degradeOpinion,
  initMatch,
  initMultiplayerMatch,
  resolveNight,
  resolveNightMulti,
  resolveVote,
  resolveVoteMulti,
  toggleReadyToVote,
} from './gameEngine';

const fixedRng = () => 0.1;

function makeBots(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `lobby-bot-${i + 1}`,
    name: `Bot ${i + 1}`,
    initials: `B${i + 1}`,
    avatarColor: '#3b82f6',
  }));
}

describe('Siluman Akuntan — Core Game Engine & SA 700/705 Rules', () => {
  it('initializes a 10-player match with Rp 1.000 Jt and WTP opinion', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'auditor_internal',
      rng: fixedRng,
    });

    expect(state.players).toHaveLength(10);
    expect(state.cash).toBe(1000);
    expect(state.opinion).toBe('WTP');
    expect(state.phase).toBe('NIGHT');
    expect(state.players.filter((p) => ROLES[p.roleId as keyof typeof ROLES].faction === 'PUTIH')).toHaveLength(6);
    expect(state.players.filter((p) => ROLES[p.roleId as keyof typeof ROLES].faction === 'HITAM')).toHaveLength(2);
  });

  it('uses authentic SA 700/705 opinion progression: WTP -> WDP -> TW -> TMP', () => {
    expect(degradeOpinion('WTP')).toBe('WDP');
    expect(degradeOpinion('WDP')).toBe('TW');
    expect(degradeOpinion('TW')).toBe('TMP');
    expect(degradeOpinion('TMP')).toBe('TMP');
  });

  it('enforces realistic 3-Division Chains for all 5 fraud schemes', () => {
    expect(FRAUD_SCHEMES.karyawan_hantu.divisionChain).toEqual(['HRD', 'Kasir', 'Auditor']);
    expect(FRAUD_SCHEMES.vendor_fiktif.divisionChain).toEqual(['Gudang', 'Pajak', 'Kasir']);
    expect(FRAUD_SCHEMES.gali_lubang.divisionChain).toEqual(['Kasir', 'Auditor', 'Pajak']);
    expect(FRAUD_SCHEMES.hapus_aset.divisionChain).toEqual(['Gudang', 'Auditor', 'Pajak']);
    expect(FRAUD_SCHEMES.bon_bodong.divisionChain).toEqual(['HRD', 'Pajak', 'Kasir']);
  });

  it('halves fraud cash loss (50%) when Kasir locks Bos Koruptor with Dual Control', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'kasir_utama',
      rng: fixedRng,
    });
    const dalang = state.players.find((p) => p.roleId === 'dalang_fraud')!;

    const morning = resolveNightMulti(
      state,
      {
        [state.humanPlayerId]: {
          actorId: state.humanPlayerId,
          roleId: 'kasir_utama',
          targetId: dalang.id,
        },
        [dalang.id]: {
          actorId: dalang.id,
          roleId: 'dalang_fraud',
          fraudSchemeId: 'vendor_fiktif', // normal loss 300 -> halved to 150
        },
      },
      fixedRng
    );

    const expectedHalved = Math.round(morning.currentMemo!.scheme.cashLoss / 2);
    expect(morning.currentMemo?.dualControlHalved).toBe(true);
    expect(morning.currentMemo?.actualLoss).toBe(expectedHalved);
    expect(morning.cash).toBe(1000 - expectedHalved);
    const kasirReport = morning.privateReports.find((r) => r.recipientId === state.humanPlayerId);
    expect(kasirReport?.body).toContain('separuh pencairan kas ditahan');
  });


  it('reduces Syndicate cash loss to Rp 100 Jt Emergency Skim when Bos Koruptor is already fired', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'auditor_internal',
      rng: fixedRng,
    });
    const deadDalangState = {
      ...state,
      players: state.players.map((p) =>
        p.roleId === 'dalang_fraud' ? { ...p, isAlive: false, firedOnDay: 1 } : p
      ),
    };

    const morning = resolveNight(deadDalangState, null, fixedRng);
    expect(morning.currentMemo?.isEmergencySkim).toBe(true);
    expect(morning.currentMemo?.actualLoss).toBe(100);
    expect(morning.cash).toBe(900);
  });

  it('Kasir Bot never outputs false clean-check alibi in Day chat', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'auditor_internal',
      rng: fixedRng,
    });
    const morning = resolveNight(state, null, fixedRng);
    const dayState = { ...morning, phase: 'DAY' as const };
    const msgs = generateBotDayMessages(dayState, fixedRng);
    const kasir = dayState.players.find((p) => p.roleId === 'kasir_utama')!;
    const kasirMsg = msgs.find((m) => m.senderId === kasir.id);
    if (kasirMsg) {
      expect(kasirMsg.body).not.toContain('Pengecekan malamku');
      expect(kasirMsg.body.toLowerCase()).toContain('otorisasi');
    }
  });

  it('HRD Bot automatically schedules 1x Skorsing on Day 2+', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'auditor_internal',
      rng: fixedRng,
    });
    const day2State = { ...state, day: 2, phase: 'DAY' as const };
    const plan = chooseBotHrdSkorsingTarget(day2State, fixedRng);
    expect(plan).not.toBeNull();
    const afterSkors = applyHrdSkorsing(day2State, plan!.targetId, plan!.actorId);
    expect(afterSkors.hrdSkorsingUsed).toBe(true);
    expect(afterSkors.stream.some((s) => s.kind === 'SKORSING_NOTICE')).toBe(true);
  });

  it('fires ZERO players and keeps Audit Opinion SAFE on a 2-way tie vote', () => {
    const participants = Array.from({ length: 7 }, (_, i) => ({
      id: `peer-${i + 1}`,
      name: `Pemain ${i + 1}`,
    }));
    const state = initMultiplayerMatch({
      roomCode: 'TIE123',
      participants,
      bots: makeBots(10 - participants.length),
      localPeerId: 'peer-1',
      rng: fixedRng,
    });
    const morning = resolveNightMulti(state, {}, fixedRng);
    const voteState = { ...morning, phase: 'VOTE' as const };
    const [p1, p2, p3, p4, p5, p6, p7] = voteState.players;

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
    expect(afterVote.lastVoteTally?.opinionDropped).toBe(false);
    expect(afterVote.opinion).toBe('WTP');
    expect(afterVote.players.every((p) => p.isAlive)).toBe(true);
  });

  it('only cancels firing for Abstain when >50% of alive voters abstain (keeping opinion safe)', () => {
    const participants = Array.from({ length: 10 }, (_, i) => ({
      id: `peer-${i + 1}`,
      name: `Pemain ${i + 1}`,
    }));
    const state = initMultiplayerMatch({
      roomCode: 'ABS123',
      participants,
      bots: [],
      localPeerId: 'peer-1',
      rng: fixedRng,
    });
    const morning = resolveNightMulti(state, {}, fixedRng);
    const voteState = { ...morning, phase: 'VOTE' as const };
    const [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10] = voteState.players;

    // 6 abstains (> 5) -> quorum failed, 0 fired, opinion safe
    const failedQuorum = resolveVoteMulti(
      voteState,
      {
        [p1.id]: p2.id,
        [p2.id]: p1.id,
        [p3.id]: p1.id,
        [p4.id]: p1.id,
        [p5.id]: 'ABSTAIN',
        [p6.id]: 'ABSTAIN',
        [p7.id]: 'ABSTAIN',
        [p8.id]: 'ABSTAIN',
        [p9.id]: 'ABSTAIN',
        [p10.id]: 'ABSTAIN',
      },
      null,
      fixedRng
    );
    expect(failedQuorum.lastVoteTally?.isQuorumFailed).toBe(true);
    expect(failedQuorum.lastVoteTally?.eliminatedPlayerId).toBeNull();
    expect(failedQuorum.opinion).toBe('WTP');

    // 5 abstains (<= 5) and 3 votes for p1 -> p1 IS fired!
    const validPlurality = resolveVoteMulti(
      voteState,
      {
        [p1.id]: p2.id,
        [p2.id]: p1.id,
        [p3.id]: p1.id,
        [p4.id]: p1.id,
        [p5.id]: p3.id,
        [p6.id]: 'ABSTAIN',
        [p7.id]: 'ABSTAIN',
        [p8.id]: 'ABSTAIN',
        [p9.id]: 'ABSTAIN',
        [p10.id]: 'ABSTAIN',
      },
      null,
      fixedRng
    );
    expect(validPlurality.lastVoteTally?.isQuorumFailed).toBe(false);
    expect(validPlurality.lastVoteTally?.eliminatedPlayerId).toBe(p1.id);
  });

  it('triggers Konsultan Eksternal solo win when voted out', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'konsultan_eksternal',
      rng: fixedRng,
    });
    const highSusp: typeof state.botSuspicion = {};
    for (const [botId, map] of Object.entries(state.botSuspicion)) {
      highSusp[botId] = { ...map, [state.humanPlayerId]: 50 };
    }
    const afterVote = resolveVote(
      { ...state, phase: 'VOTE' as const, botSuspicion: highSusp },
      'ABSTAIN',
      state.humanPlayerId,
      fixedRng
    );
    expect(afterVote.phase).toBe('GAME_OVER');
    expect(afterVote.winner?.faction).toBe('SOLO_KONSULTAN');
  });

  it('triggers Tim Hitam win when cash reaches Rp 0 Jt', () => {
    const state = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'dalang_fraud',
      rng: fixedRng,
    });
    const afterNight = resolveNight(
      {
        ...state,
        cash: 100,
        players: state.players.map((p) =>
          p.roleId === 'petugas_pajak_independen' ? { ...p, isAlive: false } : p
        ),
      },
      { actorId: state.humanPlayerId, roleId: 'dalang_fraud', fraudSchemeId: 'vendor_fiktif' },
      fixedRng
    );
    expect(afterNight.cash).toBe(0);
    expect(afterNight.phase).toBe('GAME_OVER');
    expect(afterNight.winner?.faction).toBe('HITAM');
  });

  it('is strictly idempotent when resolveNight/resolveVote are called twice in a row', () => {
    const solo = initMatch({
      humanName: 'Darwin',
      humanRoleId: 'dalang_fraud',
      rng: fixedRng,
    });
    const onceN = resolveNight(
      solo,
      { actorId: solo.humanPlayerId, roleId: 'dalang_fraud', fraudSchemeId: 'vendor_fiktif' },
      fixedRng
    );
    expect(resolveNight(onceN, null, fixedRng)).toBe(onceN);

    const voteState = { ...onceN, phase: 'VOTE' as const };
    const onceV = resolveVote(voteState, 'ABSTAIN', null, fixedRng);
    expect(resolveVote(onceV, 'ABSTAIN', null, fixedRng)).toBe(onceV);
  });

  it('personalizes Multiplayer state cleanly per peer', () => {
    const state = initMultiplayerMatch({
      roomCode: 'AUD482',
      participants: [
        { id: 'peer-host', name: 'Darwin' },
        { id: 'peer-friend', name: 'Raka' },
      ],
      bots: makeBots(8),
      localPeerId: 'peer-host',
      rng: fixedRng,
    });
    const friendView = personalizeGameState(state, 'peer-friend');
    const friendPlayer = state.players.find((p) => p.peerId === 'peer-friend')!;
    expect(friendView?.humanPlayerId).toBe(friendPlayer.id);
  });
});

describe('Siluman Akuntan — Mode Dasar (Default) vs Mode Pro', () => {
  it('defaults to Mode Dasar (ruleMode: basic) with wrongFires = 0 and maxWrongFires = 3', () => {
    const state = initMatch({ humanRoleId: 'auditor_internal', rng: () => 0.4 });
    expect(state.ruleMode).toBe('basic');
    expect(state.wrongFires).toBe(0);
    expect(state.maxWrongFires).toBe(3);
    expect(state.cash).toBe(1000);
  });

  it('produces simplified everyday Indonesian morning report & private reports in Mode Dasar', () => {
    const state = initMatch({ humanRoleId: 'auditor_internal', ruleMode: 'basic', rng: () => 0.3 });
    const target = state.players.find((p) => p.id !== state.humanPlayerId)!;
    const morning = resolveNight(
      state,
      { actorId: state.humanPlayerId, roleId: 'auditor_internal', targetId: target.id },
      () => 0.3
    );

    expect(morning.currentMemo?.simpleSummary).toContain('Rp');
    const auditorRep = morning.privateReports.find((r) => r.recipientId === state.humanPlayerId);
    expect(auditorRep).toBeDefined();
    expect(auditorRep?.body).not.toContain('Rantai 3 Divisi');
    expect(auditorRep?.body).not.toContain('Vouching');
    expect(auditorRep?.body).not.toContain('TERINDIKASI PENYIMPANGAN');
  });

  it('triggers Tim Hitam win after 3 wrong fires in Mode Dasar while keeping ties & abstain safe', () => {
    let state = initMatch({ humanRoleId: 'auditor_internal', ruleMode: 'basic', rng: () => 0.5 });
    const whites = state.players.filter(
      (p) => p.id !== state.humanPlayerId && ROLES[p.roleId as keyof typeof ROLES].faction === 'PUTIH'
    );

    // First: tie vote must NOT increment wrongFires
    const tieVoteState: GameState = { ...state, phase: 'VOTE', day: 1 };
    const tieVotes: Record<string, string | 'ABSTAIN'> = {};
    const alive = tieVoteState.players.filter((p) => p.isAlive);
    tieVotes[alive[0].id] = whites[0].id;
    tieVotes[alive[1].id] = whites[1].id;
    for (let i = 2; i < alive.length; i++) tieVotes[alive[i].id] = 'ABSTAIN';
    const tieResult = resolveVoteMulti(
      { ...tieVoteState, players: tieVoteState.players.map((p) => ({ ...p, isHuman: true })) },
      tieVotes
    );
    expect(tieResult.lastVoteTally?.eliminatedPlayerId).toBeNull();
    expect(tieResult.wrongFires).toBe(0);

    // Second: 3rd wrong fire collapses company in Mode Dasar
    const almostCollapsed: GameState = {
      ...state,
      phase: 'VOTE',
      day: 3,
      wrongFires: 2,
      opinion: 'TW',
      players: state.players.map((p) => ({ ...p, isHuman: true })),
    };
    const allVotes: Record<string, string | 'ABSTAIN'> = {};
    for (const p of almostCollapsed.players) {
      allVotes[p.id] = whites[0].id;
    }
    const afterThirdWrongFire = resolveVoteMulti(almostCollapsed, allVotes);
    expect(afterThirdWrongFire.wrongFires).toBe(3);
    expect(afterThirdWrongFire.phase).toBe('GAME_OVER');
    expect(afterThirdWrongFire.winner?.faction).toBe('HITAM');
    expect(afterThirdWrongFire.winner?.title).toContain('3X SALAH PECAT');
  });

  it('retains full SA 705 opinion & 3-Division Chain info in Mode Pro', () => {
    const state = initMatch({ humanRoleId: 'auditor_internal', ruleMode: 'pro', rng: () => 0.3 });
    expect(state.ruleMode).toBe('pro');
    const target = state.players.find((p) => p.id !== state.humanPlayerId)!;
    const morning = resolveNight(
      state,
      { actorId: state.humanPlayerId, roleId: 'auditor_internal', targetId: target.id },
      () => 0.3
    );

    const auditorRep = morning.privateReports.find((r) => r.recipientId === state.humanPlayerId);
    expect(auditorRep?.body).toContain('Rantai 3 Divisi');

    const kasir = morning.players.find((p) => p.roleId === 'kasir_utama')!;
    const kasirRep = morning.privateReports.find((r) => r.recipientId === kasir.id);
    expect(kasirRep?.body).toContain('Info rekening:');
  });

  it('syncs ruleMode cleanly in Multiplayer initMultiplayerMatch', () => {
    const basicMp = initMultiplayerMatch({
      roomCode: 'TEST01',
      participants: [
        { id: 'peer-1', name: 'Darwin' },
        { id: 'peer-2', name: 'Budi' },
      ],
      bots: makeBots(8),
      localPeerId: 'peer-1',
    });
    expect(basicMp.ruleMode).toBe('basic');

    const proMp = initMultiplayerMatch({
      roomCode: 'TEST02',
      participants: [
        { id: 'peer-1', name: 'Darwin' },
        { id: 'peer-2', name: 'Budi' },
      ],
      bots: makeBots(8),
      localPeerId: 'peer-1',
      ruleMode: 'pro',
    });
    expect(proMp.ruleMode).toBe('pro');
  });
});

describe('Kasir self-protection wording', () => {
  it('uses first person when Kasir bot guarded itself', () => {
    const s = initMatch({ humanRoleId: 'auditor_internal', rng: () => 0.2 });
    const kasir = s.players.find((p) => p.roleId === 'kasir_utama')!;
    const st = { ...s, phase: 'DAY' as const,
      players: s.players.map((p) => ({ ...p, isAlive: p.id === kasir.id || p.isHuman })),
      currentMemo: { day: 1, scheme: { id: 'karyawan_hantu', name: 'x', englishName: 'x', cashLoss: 250, expensePost: 'x', bankAccountDetail: 'x', divisionChain: ['HRD','Kasir','Auditor'], headline: 'x', evidenceSnippet: 'x' }, actualLoss: 250, divisionChain: ['HRD','Kasir','Auditor'] } as any,
      privateReports: [{ day: 1, recipientId: kasir.id, title: 'x', body: 'x', targetId: kasir.id, targetName: kasir.name }] };
    const msgs = generateBotDayMessages(st as any, () => 0.1);
    const m = msgs.find((x) => x.senderId === kasir.id)!;
    expect(m.body).not.toContain(kasir.name.replace(' (Bot)', ''));
    expect(m.body).toContain('transaksiku sendiri');
  });
});

describe('Wolvesville UX — Siap Vote (>50% Majority) & Concise 1-Line Reports', () => {
  it('advances immediately on Siap Vote in Solo (1 alive human)', () => {
    const base = initMatch({ humanRoleId: 'auditor_internal', rng: () => 0.4 });
    const dayState: GameState = { ...base, phase: 'DAY', readyToVoteIds: [] };
    const res = toggleReadyToVote(dayState, dayState.humanPlayerId);
    expect(res.state.readyToVoteIds).toEqual([dayState.humanPlayerId]);
    expect(res.shouldAdvanceToVote).toBe(true);
  });

  it('requires strictly >50% of alive humans to advance on Siap Vote in Multiplayer (4 humans -> 3 needed)', () => {
    const mp = initMultiplayerMatch({
      roomCode: 'WOLF01',
      participants: [
        { id: 'p1', name: 'A' },
        { id: 'p2', name: 'B' },
        { id: 'p3', name: 'C' },
        { id: 'p4', name: 'D' },
      ],
      bots: makeBots(6),
      localPeerId: 'p1',
      rng: () => 0.4,
    });
    const humans = mp.players.filter((p) => p.isHuman);
    let st: GameState = { ...mp, phase: 'DAY', readyToVoteIds: [] };

    // 1/4 -> false
    let r = toggleReadyToVote(st, humans[0].id);
    expect(r.shouldAdvanceToVote).toBe(false);
    st = r.state;

    // Toggle off -> 0/4 -> false
    r = toggleReadyToVote(st, humans[0].id);
    expect(r.state.readyToVoteIds).toHaveLength(0);
    st = r.state;

    // 1/4, 2/4 -> false; 3/4 -> true
    r = toggleReadyToVote(st, humans[0].id);
    expect(r.shouldAdvanceToVote).toBe(false);
    r = toggleReadyToVote(r.state, humans[1].id);
    expect(r.shouldAdvanceToVote).toBe(false);
    r = toggleReadyToVote(r.state, humans[2].id);
    expect(r.shouldAdvanceToVote).toBe(true);
    expect(r.state.readyToVoteIds).toHaveLength(3);
  });

  it('produces ultra-concise 1-line Morning News and #seat Private Check Results', () => {
    const state = initMatch({ humanRoleId: 'auditor_internal', ruleMode: 'basic', rng: () => 0.3 });
    const target = state.players.find((p) => p.id !== state.humanPlayerId)!;
    const morning = resolveNight(
      state,
      { actorId: state.humanPlayerId, roleId: 'auditor_internal', targetId: target.id },
      () => 0.3
    );

    expect(morning.currentMemo?.simpleSummary).toMatch(/Rp \d+ Jt/);
    const rep = morning.privateReports.find((r) => r.recipientId === state.humanPlayerId);
    expect(rep?.body).toContain(`#${target.seat}`);
    expect(rep?.body).toMatch(/BERSIH ✓|MENCURIGAKAN !/);
  });
});

describe('Orang Dalam, roster, strict checks, mentions', () => {
  it('roster always has 10 roles with exactly 2 koruptor, 6 honest, 2 neutral', () => {
    const ids = getActiveRoleIds();
    expect(ids).toHaveLength(10);
    const koruptors = ids.filter((id) => ROLES[id].faction === 'HITAM');
    expect(koruptors).toEqual(['dalang_fraud', 'orang_dalam']);
    expect(ids).toContain('konsultan_eksternal');
    expect(ids).toContain('karyawan');
    expect(ids).toContain('petugas_pajak_independen');
  });

  it('orang_dalam marks a target and drags them out when fired, without incrementing wrongFires', () => {
    const base = initMatch({ humanRoleId: 'orang_dalam', rng: () => 0.35 });
    const od = base.players.find((p) => p.roleId === 'orang_dalam')!;
    const victim = base.players.find((p) => p.id !== od.id && ROLES[p.roleId as keyof typeof ROLES].faction === 'PUTIH')!;
    const night = resolveNight(
      { ...base, phase: 'NIGHT' },
      { actorId: od.id, roleId: 'orang_dalam', targetId: victim.id },
      () => 0.2
    );
    expect(night.orangDalamTargetId).toBe(victim.id);
    const odReport = night.privateReports.find((r) => r.recipientId === od.id);
    expect(odReport?.body).toContain('Tumbal:');
    expect(odReport?.body).toContain(`#${victim.seat}`);

    const humans = night.players.map((p) => ({ ...p, isHuman: true }));
    const votes: Record<string, string | 'ABSTAIN'> = {};
    for (const p of humans) votes[p.id] = p.id === od.id ? victim.id : od.id;
    const voted = resolveVoteMulti({ ...night, phase: 'VOTE', players: humans, lastVoteTally: null }, votes);
    expect(voted.players.find((p) => p.id === od.id)?.isAlive).toBe(false);
    expect(voted.players.find((p) => p.id === victim.id)?.isAlive).toBe(false);
    expect(voted.wrongFires).toBe(0);
    const result = voted.stream.find((s) => s.kind === 'VOTE_RESULT');
    expect(result?.body).toContain('Orang Dalam');
    expect(result?.body).toContain('menyeret');
  });

  it('check reports are strict two-outcome KORUPTOR / BERSIH', () => {
    const state = initMatch({ humanRoleId: 'auditor_internal', ruleMode: 'basic', rng: () => 0.3 });
    const black = state.players.find((p) => ROLES[p.roleId as keyof typeof ROLES].faction === 'HITAM')!;
    const white = state.players.find((p) => p.id !== state.humanPlayerId && ROLES[p.roleId as keyof typeof ROLES].faction === 'PUTIH')!;
    const guilty = resolveNight(
      state,
      { actorId: state.humanPlayerId, roleId: 'auditor_internal', targetId: black.id },
      () => 0.3
    );
    const clean = resolveNight(
      state,
      { actorId: state.humanPlayerId, roleId: 'auditor_internal', targetId: white.id },
      () => 0.3
    );
    const g = guilty.privateReports.find((r) => r.recipientId === state.humanPlayerId)!;
    const c = clean.privateReports.find((r) => r.recipientId === state.humanPlayerId)!;
    expect(g.body).toContain('KORUPTOR !');
    expect(c.body).toContain('BERSIH ✓');
  });

  it('mention helper matches #1 but not #10', () => {
    expect(isMentioningPlayer('#1 sus', 1, 'Darwin')).toBe(true);
    expect(isMentioningPlayer('#1?', 1, 'Darwin')).toBe(true);
    expect(isMentioningPlayer('#10 aman', 1, 'Darwin')).toBe(false);
    expect(isMentioningPlayer('hai darwin', 1, 'Darwin Nicolas')).toBe(true);
  });
});
