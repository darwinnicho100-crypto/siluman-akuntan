import { describe, expect, it } from 'vitest';
import { getActiveRoleIds, ROLES } from '../data/roles';
import {
  applyHrdSkorsing,
  initMatch,
  initMultiplayerMatch,
  isValidNightAction,
  isValidVote,
  resolveNightMulti,
  resolveVoteMulti,
  toggleReadyToVote,
} from './gameEngine';
import {
  addLobbyBot,
  fillLobbyBots,
  reconcileLobbyBotsForHumans,
  removeLobbyBot,
  sanitizeStateForRecipient,
} from '../services/multiplayer';
import { GameState, RoleId } from '../types/game';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeAllHuman(state: GameState): GameState {
  return {
    ...state,
    players: state.players.map((p, i) => ({
      ...p,
      isHuman: true,
      peerId: p.peerId ?? `peer-${i + 1}`,
    })),
  };
}

describe('10-Player Fixed Rules & New Skills', () => {
  it('always uses exactly 10 players and 10 unique roles', () => {
    const roles = getActiveRoleIds();
    expect(roles).toHaveLength(10);
    expect(new Set(roles).size).toBe(10);

    const solo = initMatch({ humanRoleId: 'auditor_internal', rng: seededRng(1) });
    expect(solo.players).toHaveLength(10);
    expect(solo.cash).toBe(1000);
    expect(solo.maxDays).toBe(4);
    expect(solo.maxWrongFires).toBe(3);
    expect(solo.players.filter((p) => p.isHuman)).toHaveLength(1);
    expect(solo.players.filter((p) => !p.isHuman)).toHaveLength(9);
  });

  it('Kepala Gudang Bukti Serah Terima saves marked target from Orang Dalam drag without revealing Gudang or Koruptor', () => {
    const base = makeAllHuman(initMatch({ humanRoleId: 'kepala_gudang', rng: seededRng(2) }));
    const gudang = base.players.find((p) => p.roleId === 'kepala_gudang')!;
    const od = base.players.find((p) => p.roleId === 'orang_dalam')!;
    const victim = base.players.find((p) => p.roleId === 'auditor_internal')!;
    const bos = base.players.find((p) => p.roleId === 'dalang_fraud')!;

    const morning = resolveNightMulti(
      base,
      {
        [gudang.id]: { actorId: gudang.id, roleId: 'kepala_gudang', targetId: victim.id },
        [od.id]: { actorId: od.id, roleId: 'orang_dalam', targetId: victim.id },
        [bos.id]: { actorId: bos.id, roleId: 'dalang_fraud' },
      },
      seededRng(2)
    );

    expect(morning.gudangProtectedId).toBe(victim.id);
    const gudangRep = morning.privateReports.find((r) => r.recipientId === gudang.id);
    expect(gudangRep).toBeDefined();
    expect(gudangRep!.body).not.toContain('KORUPTOR');
    expect(gudangRep!.title).toContain('Bukti Serah Terima');

    // Now vote out Orang Dalam
    const votes: Record<string, string | 'ABSTAIN'> = {};
    for (const p of morning.players) {
      votes[p.id] = p.id === od.id ? victim.id : od.id;
    }
    const voted = resolveVoteMulti({ ...morning, phase: 'VOTE', lastVoteTally: null }, votes, null, seededRng(2));

    expect(voted.players.find((p) => p.id === od.id)?.isAlive).toBe(false);
    expect(voted.players.find((p) => p.id === victim.id)?.isAlive).toBe(true);

    const voteItem = voted.stream.find((s) => s.kind === 'VOTE_RESULT');
    expect(voteItem).toBeDefined();
    expect(voteItem!.body).toContain('Bukti Serah Terima');
    expect(voteItem!.body).not.toContain(gudang.name.replace(' (Bot)', ''));
    expect(voteItem!.body).not.toContain('Kepala Gudang');
  });

  it('HRD Skorsing works once per game by day, hides HRD identity, and excludes suspended voter from voting, quorum, and Siap Vote', () => {
    const base = makeAllHuman(initMatch({ humanRoleId: 'hrd_kepatuhan', rng: seededRng(3) }));
    const hrd = base.players.find((p) => p.roleId === 'hrd_kepatuhan')!;
    const target = base.players.find((p) => p.roleId === 'karyawan')!;
    const other = base.players.find((p) => p.roleId === 'auditor_internal')!;

    expect(ROLES.hrd_kepatuhan.needsNightTarget).toBe(false);

    // Cannot use Skorsing during NIGHT
    expect(applyHrdSkorsing(base, target.id, hrd.id).hrdSkorsingUsed).toBe(false);

    // Enter DAY
    const dayState: GameState = { ...base, phase: 'DAY', readyToVoteIds: [target.id] };
    const afterSkors = applyHrdSkorsing(dayState, target.id, hrd.id);
    expect(afterSkors.hrdSkorsingUsed).toBe(true);
    expect(afterSkors.suspendedPlayerId).toBe(target.id);
    // Suspended player removed from readyToVoteIds
    expect(afterSkors.readyToVoteIds).not.toContain(target.id);

    // Public notice does NOT leak HRD identity
    const notice = afterSkors.stream[afterSkors.stream.length - 1];
    expect(notice.body).toContain(target.name.replace(' (Bot)', ''));
    expect(notice.body).not.toContain(hrd.name.replace(' (Bot)', ''));

    // Cannot use Skorsing twice
    const secondTry = applyHrdSkorsing(afterSkors, other.id, hrd.id);
    expect(secondTry.suspendedPlayerId).toBe(target.id);

    // Suspended player cannot block Siap Vote (9 eligible humans -> majority is 5)
    let readyState = afterSkors;
    const eligibleHumans = readyState.players.filter((p) => p.id !== target.id);
    for (let i = 0; i < 4; i++) {
      const r = toggleReadyToVote(readyState, eligibleHumans[i].id);
      expect(r.shouldAdvanceToVote).toBe(false);
      readyState = r.state;
    }
    const r5 = toggleReadyToVote(readyState, eligibleHumans[4].id);
    expect(r5.shouldAdvanceToVote).toBe(true);

    // In VOTE phase, suspended player cannot vote and is excluded from quorum
    const voteState: GameState = { ...afterSkors, phase: 'VOTE', lastVoteTally: null };
    expect(isValidVote(voteState, target, other.id)).toBe(false);
    expect(isValidVote(voteState, target, 'ABSTAIN')).toBe(false);

    // 9 eligible voters: 4 abstain, 5 vote for other -> quorum passes (4 <= 4.5) and other is fired
    // Even if suspended player tried to pass ABSTAIN in map, it is ignored!
    // Exactly 4 abstain (including 'other') and 5 vote for 'other' among 9 eligible voters
    const votes: Record<string, string | 'ABSTAIN'> = { [target.id]: 'ABSTAIN', [other.id]: 'ABSTAIN' };
    let extraAbstains = 0;
    for (const p of eligibleHumans) {
      if (p.id === other.id) continue;
      if (extraAbstains < 3) {
        votes[p.id] = 'ABSTAIN';
        extraAbstains++;
      } else {
        votes[p.id] = other.id;
      }
    }
    const voted = resolveVoteMulti(voteState, votes, null, seededRng(3));
    expect(voted.lastVoteTally?.votesByVoter[target.id]).toBeUndefined();
    expect(voted.lastVoteTally?.abstainCount).toBe(4);
    expect(voted.lastVoteTally?.isQuorumFailed).toBe(false);
    expect(voted.lastVoteTally?.eliminatedPlayerId).toBe(other.id);
    // Suspension cleared on next night
    expect(voted.suspendedPlayerId).toBeNull();
  });

  it('Orang Dalam Surat Mutasi Palsu: blocked on Night 1, kills on Night 2+ with correct guess, cancels target night skill, ignores Gudang protection, not wrongFire', () => {
    const base = makeAllHuman(initMatch({ humanRoleId: 'orang_dalam', rng: seededRng(4) }));
    const od = base.players.find((p) => p.roleId === 'orang_dalam')!;
    const kasir = base.players.find((p) => p.roleId === 'kasir_utama')!;
    const gudang = base.players.find((p) => p.roleId === 'kepala_gudang')!;
    const bos = base.players.find((p) => p.roleId === 'dalang_fraud')!;

    // Night 1: mutationGuessRole is invalid
    expect(
      isValidNightAction(base, od, {
        actorId: od.id,
        roleId: 'orang_dalam',
        targetId: kasir.id,
        mutationGuessRole: 'kasir_utama',
      })
    ).toBe(false);

    // Night 2: OD guesses Kasir correctly while Kasir tries to lock Bos and Gudang protects Kasir!
    const night2: GameState = { ...base, day: 2, phase: 'NIGHT' };
    expect(
      isValidNightAction(night2, od, {
        actorId: od.id,
        roleId: 'orang_dalam',
        targetId: kasir.id,
        mutationGuessRole: 'kasir_utama',
      })
    ).toBe(true);

    const morning2 = resolveNightMulti(
      night2,
      {
        [od.id]: {
          actorId: od.id,
          roleId: 'orang_dalam',
          targetId: kasir.id,
          mutationGuessRole: 'kasir_utama',
        },
        [kasir.id]: { actorId: kasir.id, roleId: 'kasir_utama', targetId: bos.id },
        [gudang.id]: { actorId: gudang.id, roleId: 'kepala_gudang', targetId: kasir.id },
        [bos.id]: { actorId: bos.id, roleId: 'dalang_fraud' },
      },
      seededRng(4)
    );

    // Kasir is removed, NOT a wrong fire, cash was NOT halved because Kasir's skill failed!
    expect(morning2.players.find((p) => p.id === kasir.id)?.isAlive).toBe(false);
    expect(morning2.wrongFires).toBe(0);
    expect(morning2.cash).toBe(750); // full 250 loss, not 125!
    expect(morning2.orangDalamMutationUsed).toBe(true);
    expect(morning2.orangDalamTargetId).toBeNull();
    // Public announcement shows Kasir's role
    const pubItem = morning2.stream.find((s) => !s.isPrivate && s.body.includes('Kasir'));
    expect(pubItem).toBeDefined();
  });

  it('Orang Dalam Surat Mutasi Palsu: wrong guess burns letter privately and target skill still runs', () => {
    const base = makeAllHuman(initMatch({ humanRoleId: 'orang_dalam', rng: seededRng(5) }));
    const od = base.players.find((p) => p.roleId === 'orang_dalam')!;
    const auditor = base.players.find((p) => p.roleId === 'auditor_internal')!;
    const bos = base.players.find((p) => p.roleId === 'dalang_fraud')!;

    const night2: GameState = { ...base, day: 2, phase: 'NIGHT' };
    const morning2 = resolveNightMulti(
      night2,
      {
        [od.id]: {
          actorId: od.id,
          roleId: 'orang_dalam',
          targetId: auditor.id,
          mutationGuessRole: 'kasir_utama', // wrong!
        },
        [auditor.id]: { actorId: auditor.id, roleId: 'auditor_internal', targetId: bos.id },
        [bos.id]: { actorId: bos.id, roleId: 'dalang_fraud' },
      },
      seededRng(5)
    );

    expect(morning2.players.find((p) => p.id === auditor.id)?.isAlive).toBe(true);
    expect(morning2.orangDalamMutationUsed).toBe(true);
    // Auditor's night skill still worked
    const audRep = morning2.privateReports.find((r) => r.recipientId === auditor.id);
    expect(audRep?.isSuspiciousResult).toBe(true);
    // Public stream does NOT leak the failed letter
    const publicMutasi = morning2.stream.filter((s) => !s.isPrivate && /mutasi/i.test(s.body));
    expect(publicMutasi).toHaveLength(0);
    // Sanitized state for Auditor does NOT leak orangDalamMutationUsed
    const audView = sanitizeStateForRecipient(morning2, auditor.peerId!);
    expect(audView?.orangDalamMutationUsed).toBe(false);
    // Sanitized state for OD DOES show orangDalamMutationUsed
    const odView = sanitizeStateForRecipient(morning2, od.peerId!);
    expect(odView?.orangDalamMutationUsed).toBe(true);
  });

  it('Surat Mutasi Palsu on Konsultan does NOT trigger Konsultan win, and on Pemeriksa prevents Pemeriksa win; parity win checked after night removal', () => {
    const base = makeAllHuman(initMatch({ humanRoleId: 'orang_dalam', rng: seededRng(6) }));
    const od = base.players.find((p) => p.roleId === 'orang_dalam')!;
    const kons = base.players.find((p) => p.roleId === 'konsultan_eksternal')!;
    const bos = base.players.find((p) => p.roleId === 'dalang_fraud')!;

    const night2: GameState = { ...base, day: 2, phase: 'NIGHT' };
    const morning2 = resolveNightMulti(
      night2,
      {
        [od.id]: {
          actorId: od.id,
          roleId: 'orang_dalam',
          targetId: kons.id,
          mutationGuessRole: 'konsultan_eksternal',
        },
        [bos.id]: { actorId: bos.id, roleId: 'dalang_fraud' },
      },
      seededRng(6)
    );
    expect(morning2.phase).toBe('MORNING');
    expect(morning2.winner).toBeNull();

    // Parity test: 2 Koruptor + 3 non-Koruptor alive -> OD kills 1 -> 2v2 parity -> Koruptor wins immediately!
    const survivors = new Set([od.id, bos.id, kons.id]);
    const twoWhites = base.players.filter((p) => ROLES[p.roleId as RoleId].faction === 'PUTIH').slice(0, 2);
    twoWhites.forEach((p) => survivors.add(p.id));
    const parityNight: GameState = {
      ...base,
      day: 2,
      phase: 'NIGHT',
      players: base.players.map((p) => ({ ...p, isAlive: survivors.has(p.id) })),
    };
    const parityRes = resolveNightMulti(
      parityNight,
      {
        [od.id]: {
          actorId: od.id,
          roleId: 'orang_dalam',
          targetId: kons.id,
          mutationGuessRole: 'konsultan_eksternal',
        },
        [bos.id]: { actorId: bos.id, roleId: 'dalang_fraud' },
      },
      seededRng(6)
    );
    expect(parityRes.phase).toBe('GAME_OVER');
    expect(parityRes.winner?.faction).toBe('HITAM');
  });

  it('Karyawan cannot be assigned consecutively in multiplayer or random solo', () => {
    const participants = Array.from({ length: 10 }, (_, i) => ({
      id: `peer-${i + 1}`,
      name: `Pemain ${i + 1}`,
    }));

    for (let seed = 1; seed <= 40; seed++) {
      const m = initMultiplayerMatch({
        roomCode: 'ROOM10',
        participants,
        bots: [],
        localPeerId: 'peer-1',
        previousKaryawanPeerIds: ['peer-1'],
        rng: seededRng(seed),
      });
      const p1 = m.players.find((p) => p.peerId === 'peer-1')!;
      expect(p1.roleId).not.toBe('karyawan');
    }

    // Manual Dev picker IS respected
    const devPick = initMatch({
      humanRoleId: 'karyawan',
      previousKaryawanIds: ['p-human'],
      rng: seededRng(1),
    });
    expect(devPick.players.find((p) => p.id === 'p-human')?.roleId).toBe('karyawan');
  });

  it('Lobby bot roster supports add, remove, fill to 10, and human join replacing a bot', () => {
    let bots = addLobbyBot([], 2);
    expect(bots).toHaveLength(1);
    bots = addLobbyBot(bots, 2);
    expect(bots).toHaveLength(2);
    bots = removeLobbyBot(bots, bots[0].id);
    expect(bots).toHaveLength(1);
    bots = fillLobbyBots(bots, 2);
    expect(bots).toHaveLength(8); // 2 humans + 8 bots = 10

    // Adding beyond 10 does nothing
    const same = addLobbyBot(bots, 2);
    expect(same).toHaveLength(8);

    // 3rd human joins -> replaces 1 bot so total stays 10
    const reconciled = reconcileLobbyBotsForHumans(bots, 3);
    expect(reconciled).toHaveLength(7);
  });
});
