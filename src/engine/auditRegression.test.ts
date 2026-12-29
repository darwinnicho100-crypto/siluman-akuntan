import { describe, expect, it } from 'vitest';
import { getActiveRoleIds, getRoleSummary, ROLES } from '../data/roles';
import {
  applyHrdSidak,
  checkWinCondition,
  initMatch,
  initMultiplayerMatch,
  isValidNightAction,
  isValidVote,
  resolveNight,
  resolveNightMulti,
  resolveVoteMulti,
  toggleReadyToVote,
} from './gameEngine';
import { generateBotDayMessages, generateBotNightAction } from './botAI';
import {
  decryptJson,
  deriveSharedAesKey,
  encryptJson,
  generateEcdhKeyPair,
} from '../services/crypto';
import {
  personalizeGameState,
  sanitizeStateForRecipient,
} from '../services/multiplayer';
import { buildMatchLogText } from '../utils/logExport';
import { isMentioningPlayer } from '../utils/mentions';
import { GameState, RoleId } from '../types/game';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Audit Regression Suite (C1-C5, H1-H11, M1-M12)', () => {
  it('C1: Konsultan Licik has needsNightTarget=false and resolves night cleanly without target', () => {
    expect(ROLES.konsultan_eksternal.needsNightTarget).toBe(false);
    const state = initMatch({
      humanRoleId: 'konsultan_eksternal',
      expansionEnabled: true,
      playerCount: 10,
      rng: seededRng(11),
    });
    const human = state.players.find((p) => p.id === state.humanPlayerId)!;
    expect(
      isValidNightAction(state, human, {
        actorId: human.id,
        roleId: 'konsultan_eksternal',
      })
    ).toBe(true);

    const morning = resolveNight(
      state,
      { actorId: human.id, roleId: 'konsultan_eksternal' },
      seededRng(12)
    );
    expect(morning.phase).toBe('MORNING');
    expect(
      morning.privateReports.find((r) => r.recipientId === human.id)?.body
    ).toContain('voting');
  });

  it('C2: sanitizeStateForRecipient strips all hidden roles, other private reports, matchLog, botSuspicion, nightActionsHistory, and role targets', () => {
    const state = initMultiplayerMatch({
      roomCode: 'PRIV01',
      participants: [
        { id: 'peer-host', name: 'Host' },
        { id: 'peer-a', name: 'GuestA' },
        { id: 'peer-b', name: 'GuestB' },
      ],
      localPeerId: 'peer-host',
      expansionEnabled: true,
      playerCount: 10,
      rng: seededRng(42),
    });

    // Advance one night so privateReports, matchLog, nightActionsHistory, orangDalamTargetId, independentTaxGuessId are populated
    const morning = resolveNightMulti(state, {}, seededRng(43));
    const guestA = morning.players.find((p) => p.peerId === 'peer-a')!;
    const guestAView = sanitizeStateForRecipient(morning, 'peer-a');
    expect(guestAView).not.toBeNull();
    const view = guestAView!;

    expect(view.humanPlayerId).toBe(guestA.id);
    expect(view.matchLog).toEqual([]);
    expect(view.nightActionsHistory).toEqual({});
    expect(view.botSuspicion).toEqual({});

    // Check every player's role visibility
    const myFaction = ROLES[guestA.roleId as RoleId].faction;
    for (const p of view.players) {
      const orig = morning.players.find((o) => o.id === p.id)!;
      const expectedVisible =
        p.id === guestA.id ||
        !orig.isAlive ||
        (myFaction === 'HITAM' && ROLES[orig.roleId as RoleId].faction === 'HITAM');
      if (expectedVisible) {
        expect(p.roleId).toBe(orig.roleId);
      } else {
        expect(p.roleId).toBe('hidden');
      }
      expect(p.isFramedTonight).toBeUndefined();
      expect(p.isProtectedTonight).toBeUndefined();
    }

    // Only own private reports & own private stream items
    for (const r of view.privateReports) {
      expect(r.recipientId).toBe(guestA.id);
    }
    for (const s of view.stream) {
      if (s.isPrivate) {
        expect(s.recipientId).toBe(guestA.id);
      }
    }

    // Role-specific secrets hidden unless holder
    if (guestA.roleId !== 'orang_dalam') {
      expect(view.orangDalamTargetId).toBeNull();
    }
    if (guestA.roleId !== 'petugas_pajak_independen') {
      expect(view.independentTaxGuessId).toBeNull();
    }
  });

  it('C2: WebCrypto ECDH + AES-GCM ensures per-recipient confidentiality (third party cannot decrypt)', async () => {
    const [hostKeys, guestAKeys, guestBKeys] = await Promise.all([
      generateEcdhKeyPair(),
      generateEcdhKeyPair(),
      generateEcdhKeyPair(),
    ]);

    const hostToA = await deriveSharedAesKey(hostKeys.privateKey, guestAKeys.publicKeyJwk);
    const aToHost = await deriveSharedAesKey(guestAKeys.privateKey, hostKeys.publicKeyJwk);
    const bToHost = await deriveSharedAesKey(guestBKeys.privateKey, hostKeys.publicKeyJwk);

    const secretPayload = { type: 'STATE_SYNC', role: 'auditor_internal', secret: 'only-for-A' };
    const envelope = await encryptJson(hostToA, secretPayload);

    // Guest A decrypts cleanly
    const decryptedByA = await decryptJson<typeof secretPayload>(aToHost, envelope);
    expect(decryptedByA).toEqual(secretPayload);

    // Guest B cannot decrypt Guest A's envelope
    await expect(decryptJson(bToHost, envelope)).rejects.toThrow();
  });

  it('C3 & H6: Engine rejects illegal night targets (dead, self, Orang Dalam -> Koruptor) and illegal votes', () => {
    const state = initMatch({
      humanRoleId: 'orang_dalam',
      expansionEnabled: true,
      playerCount: 10,
      rng: seededRng(99),
    });
    const od = state.players.find((p) => p.roleId === 'orang_dalam')!;
    const bos = state.players.find((p) => p.roleId === 'dalang_fraud')!;
    const white = state.players.find((p) => ROLES[p.roleId as RoleId].faction === 'PUTIH')!;

    // H6: Orang Dalam cannot target Bos Koruptor or self
    expect(
      isValidNightAction(state, od, {
        actorId: od.id,
        roleId: 'orang_dalam',
        targetId: bos.id,
      })
    ).toBe(false);
    expect(
      isValidNightAction(state, od, {
        actorId: od.id,
        roleId: 'orang_dalam',
        targetId: od.id,
      })
    ).toBe(false);
    expect(
      isValidNightAction(state, od, {
        actorId: od.id,
        roleId: 'orang_dalam',
        targetId: white.id,
      })
    ).toBe(true);

    // Engine rejects illegal Orang Dalam -> Bos submission
    const afterIllegal = resolveNight(
      state,
      { actorId: od.id, roleId: 'orang_dalam', targetId: bos.id },
      seededRng(100)
    );
    expect(afterIllegal.orangDalamTargetId).toBeNull();

    // Illegal votes (self-vote & dead target) coerced to ABSTAIN
    const deadPlayers = afterIllegal.players.map((p) =>
      p.id === white.id ? { ...p, isAlive: false, firedOnDay: 1 } : p
    );
    const voteState: GameState = {
      ...afterIllegal,
      phase: 'VOTE',
      players: deadPlayers,
      lastVoteTally: null,
    };
    expect(isValidVote(voteState, od, od.id)).toBe(false);
    expect(isValidVote(voteState, od, white.id)).toBe(false);

    const voted = resolveVoteMulti(voteState, { [od.id]: white.id }, null, seededRng(101));
    expect(voted.lastVoteTally?.votesByVoter[od.id]).toBe('ABSTAIN');
  });

  it('C4: Missing human night actions are skipped (not bot-filled), missing votes abstain, and offline >30s excluded from Siap Vote', () => {
    const state = initMultiplayerMatch({
      roomCode: 'SAFE45',
      participants: [
        { id: 'p1', name: 'Host' },
        { id: 'p2', name: 'Guest1' },
        { id: 'p3', name: 'Guest2' },
      ],
      localPeerId: 'p1',
      rng: seededRng(7),
    });
    expect(state.phaseRemainingSec).toBe(45);
    expect(state.phaseTotalSec).toBe(45);

    const p2 = state.players.find((p) => p.peerId === 'p2')!;
    // Resolve night with empty human submissions -> p2's night action is skipped (not in nightActionsHistory)
    const morning = resolveNightMulti(state, {}, seededRng(8));
    expect(morning.nightActionsHistory[1].some((a) => a.actorId === p2.id)).toBe(false);

    // Offline player excluded from Siap Vote majority
    const dayState: GameState = { ...morning, phase: 'DAY', readyToVoteIds: [] };
    const p1 = dayState.players.find((p) => p.peerId === 'p1')!;
    const p3 = dayState.players.find((p) => p.peerId === 'p3')!;
    // With 3 alive humans, 1 ready is not enough; excluding p2 & p3 makes 1 ready enough
    const r1 = toggleReadyToVote(dayState, p1.id);
    expect(r1.shouldAdvanceToVote).toBe(false);
    const r2 = toggleReadyToVote(dayState, p1.id, new Set([p2.id, p3.id]));
    expect(r2.shouldAdvanceToVote).toBe(true);
  });

  it('C5: Room caps at 10 participants and non-participants receive null state (never host identity)', () => {
    const twelve = Array.from({ length: 12 }, (_, i) => ({
      id: `peer-${i + 1}`,
      name: `User${i + 1}`,
    }));
    const state = initMultiplayerMatch({
      roomCode: 'CAP10X',
      participants: twelve,
      localPeerId: 'peer-1',
      expansionEnabled: true,
      playerCount: 10,
      rng: seededRng(15),
    });
    expect(state.players.length).toBe(10);
    expect(sanitizeStateForRecipient(state, 'peer-11')).toBeNull();
    expect(personalizeGameState(state, 'peer-11')).toBeNull();
  });

  it('H1, H7, H8-H11: Role copy accuracy and makelar_faktur removed', () => {
    expect('makelar_faktur' in ROLES).toBe(false);
    expect(ROLES.petugas_pajak_independen.abilityName).toBe('Tunjuk Bos');
    expect(ROLES.petugas_pajak_independen.summary).toBe(
      'Tunjuk 1 pegawai yang kamu yakini Bos Koruptor. Kalau benar dan kamu masih bertahan, kamu menang saat game selesai.'
    );
    expect(getRoleSummary('kasir_utama', false)).toBe(
      'Kunci otorisasi 1 pegawai tiap malam. Kalau dia Bos Koruptor, uang yang hilang cuma setengah.'
    );
    expect(getRoleSummary('kasir_utama', true)).toContain('fitnah');
    expect(ROLES.konsultan_eksternal.summary).toContain('Orang Dalam');
  });

  it('H2 & H3: 7-player match logs and bot chat contain no fitnah wording and no "dijaga Kasir"', () => {
    const state = initMatch({ humanRoleId: 'auditor_internal', rng: seededRng(21) });
    const morning = resolveNight(state, null, seededRng(22));
    for (const entry of morning.matchLog) {
      expect(entry.text.toLowerCase()).not.toContain('fitnah');
      expect(entry.text.toLowerCase()).not.toContain('dijaga kasir');
    }
    const dayMsgs = generateBotDayMessages({ ...morning, phase: 'DAY' }, seededRng(23));
    for (const m of dayMsgs) {
      expect(m.body.toLowerCase()).not.toContain('fitnah');
    }
  });

  it('H4: Pemeriksa Pajak must be alive to win solo', () => {
    const state = initMatch({
      humanRoleId: 'auditor_internal',
      expansionEnabled: true,
      playerCount: 10,
      rng: seededRng(31),
    });
    const dalang = state.players.find((p) => p.roleId === 'dalang_fraud')!;
    const tax = state.players.find((p) => p.roleId === 'petugas_pajak_independen')!;

    // Kill all black players AND kill Pemeriksa Pajak -> PUTIH wins, not SOLO_PAJAK
    const deadTaxState: GameState = {
      ...state,
      independentTaxGuessId: dalang.id,
      players: state.players.map((p) =>
        ROLES[p.roleId as RoleId].faction === 'HITAM' || p.id === tax.id
          ? { ...p, isAlive: false, firedOnDay: 1 }
          : p
      ),
    };
    expect(checkWinCondition(deadTaxState)?.faction).toBe('PUTIH');

    // Keep Pemeriksa Pajak alive -> SOLO_PAJAK wins
    const aliveTaxState: GameState = {
      ...state,
      independentTaxGuessId: dalang.id,
      players: state.players.map((p) =>
        ROLES[p.roleId as RoleId].faction === 'HITAM'
          ? { ...p, isAlive: false, firedOnDay: 1 }
          : p
      ),
    };
    expect(checkWinCondition(aliveTaxState)?.faction).toBe('SOLO_PAJAK');
  });

  it('H5: Living neutrals count as non-koruptor for parity', () => {
    const state = initMatch({
      humanRoleId: 'auditor_internal',
      expansionEnabled: true,
      playerCount: 10,
      rng: seededRng(33),
    });
    // Leave 2 HITAM alive, 1 PUTIH alive, 2 NETRAL alive -> 2 vs 3 -> no parity win yet!
    const blacks = state.players.filter((p) => ROLES[p.roleId as RoleId].faction === 'HITAM');
    const whites = state.players.filter((p) => ROLES[p.roleId as RoleId].faction === 'PUTIH');
    const keepIds = new Set([
      blacks[0].id,
      blacks[1].id,
      whites[0].id,
      ...state.players
        .filter((p) => ROLES[p.roleId as RoleId].faction === 'NETRAL')
        .map((p) => p.id),
    ]);
    const parityState: GameState = {
      ...state,
      players: state.players.map((p) => ({ ...p, isAlive: keepIds.has(p.id) })),
    };
    expect(checkWinCondition(parityState)).toBeNull();
  });

  it('H7 & M2: Konsultan dragged by Orang Dalam does NOT win solo, and drag text appends rather than overwrites', () => {
    const state = initMatch({
      humanRoleId: 'orang_dalam',
      expansionEnabled: true,
      playerCount: 10,
      rng: seededRng(55),
    });
    const od = state.players.find((p) => p.roleId === 'orang_dalam')!;
    const konsultan = state.players.find((p) => p.roleId === 'konsultan_eksternal')!;
    const night = resolveNight(
      state,
      { actorId: od.id, roleId: 'orang_dalam', targetId: konsultan.id },
      seededRng(56)
    );
    const allHumans = night.players.map((p) => ({ ...p, isHuman: true }));
    const votes: Record<string, string | 'ABSTAIN'> = {};
    for (const p of allHumans) votes[p.id] = p.id === od.id ? konsultan.id : od.id;

    const voted = resolveVoteMulti(
      { ...night, phase: 'VOTE', players: allHumans, lastVoteTally: null },
      votes,
      null,
      seededRng(57)
    );
    expect(voted.players.find((p) => p.id === konsultan.id)?.isAlive).toBe(false);
    expect(voted.winner?.faction).not.toBe('SOLO_KONSULTAN');

    // M2: Vote result keeps original role/faction text AND appends drag sentence
    const vr = voted.stream.find((s) => s.kind === 'VOTE_RESULT')!;
    expect(vr.body).toContain('resmi DIPECAT');
    expect(vr.body).toContain('Koruptor (tepat sasaran!)');
    expect(vr.body).toContain('Sebelum keluar, dia menyeret');
  });

  it('M3: Framing caveat stays on reports made while Tukang Fitnah was alive, removed on checks after he is fired', () => {
    const state = initMatch({
      humanRoleId: 'auditor_internal',
      expansionEnabled: true,
      playerCount: 10,
      rng: seededRng(61),
    });
    const bos = state.players.find((p) => p.roleId === 'dalang_fraud')!;
    const framer = state.players.find((p) => p.roleId === 'pemalsu_ttd')!;

    // Night 1: Tukang Fitnah alive -> caveat present
    const m1 = resolveNight(
      state,
      { actorId: state.humanPlayerId, roleId: 'auditor_internal', targetId: bos.id },
      seededRng(62)
    );
    const rep1 = m1.privateReports.find((r) => r.day === 1 && r.recipientId === state.humanPlayerId)!;
    expect(rep1.body).toContain('kena fitnah');

    // Fire Tukang Fitnah, advance to Night 2 -> caveat gone on Night 2, kept on Night 1!
    const night2State: GameState = {
      ...m1,
      phase: 'NIGHT',
      day: 2,
      players: m1.players.map((p) => (p.id === framer.id ? { ...p, isAlive: false, firedOnDay: 1 } : p)),
    };
    const m2 = resolveNight(
      night2State,
      { actorId: state.humanPlayerId, roleId: 'auditor_internal', targetId: bos.id },
      seededRng(63)
    );
    const oldRep1 = m2.privateReports.find((r) => r.day === 1 && r.recipientId === state.humanPlayerId)!;
    const newRep2 = m2.privateReports.find((r) => r.day === 2 && r.recipientId === state.humanPlayerId)!;
    expect(oldRep1.body).toContain('kena fitnah');
    expect(newRep2.body).toContain('KORUPTOR !');
    expect(newRep2.body).not.toContain('fitnah');

    // Day 2 HRD Sidak also has no fitnah caveat
    const hrd = m2.players.find((p) => p.roleId === 'hrd_kepatuhan')!;
    const sidaked = applyHrdSidak({ ...m2, phase: 'DAY' }, bos.id, hrd.id);
    const sidakItem = sidaked.stream.find((s) => s.kind === 'SIDAK_REVEAL')!;
    expect(sidakItem.body).not.toContain('fitnah');
  });

  it('M4: Log export labels only local player as (KAMU) and other humans as (PEMAIN)', () => {
    const state = initMultiplayerMatch({
      roomCode: 'LOG01',
      participants: [
        { id: 'p1', name: 'Darwin' },
        { id: 'p2', name: 'Rina' },
      ],
      localPeerId: 'p1',
      rng: seededRng(70),
    });
    const text = buildMatchLogText(state);
    expect(text).toContain('#1 Darwin (KAMU)');
    expect(text).toContain('#2 Rina (PEMAIN)');
    expect(text).not.toContain('Rina (KAMU)');
  });

  it('M12: Mention helper matches first name only if unique in the match', () => {
    const uniqueNames = ['Budi Santoso', 'Maya Anggraini', 'Rina Sari'];
    const dupNames = ['Budi Santoso', 'Budi Hartono', 'Rina Sari'];

    expect(isMentioningPlayer('Budi sus banget', 1, 'Budi Santoso', uniqueNames)).toBe(true);
    expect(isMentioningPlayer('Budi sus banget', 1, 'Budi Santoso', dupNames)).toBe(false);
    expect(isMentioningPlayer('Budi Santoso sus', 1, 'Budi Santoso', dupNames)).toBe(true);
    expect(isMentioningPlayer('#1 sus', 1, 'Budi Santoso', dupNames)).toBe(true);
  });

  it('Simulates 100 full bot matches each for 7, 8, 9, and 10 players with zero stalls, crashes, or illegal targets', () => {
    const counts = [7, 8, 9, 10] as const;
    const summary: Record<number, Record<string, number>> = {};

    for (const playerCount of counts) {
      const wins: Record<string, number> = {
        PUTIH: 0,
        HITAM: 0,
        SOLO_KONSULTAN: 0,
        SOLO_PAJAK: 0,
      };
      const expansionEnabled = playerCount > 7;
      const activeRoles = getActiveRoleIds(expansionEnabled, playerCount);

      for (let i = 0; i < 100; i++) {
        const rng = seededRng(playerCount * 10000 + i + 1);
        const humanRoleId = activeRoles[i % activeRoles.length];
        let state = initMatch({
          humanRoleId,
          ruleMode: i % 2 === 0 ? 'basic' : 'pro',
          expansionEnabled,
          playerCount,
          rng,
        });
        // Convert human slot to bot for full autonomous simulation
        state = {
          ...state,
          players: state.players.map((p) => ({ ...p, isHuman: false })),
        };
        // Seed botSuspicion for seat 1 as well
        const susp: Record<string, Record<string, number>> = { ...state.botSuspicion };
        for (const p of state.players) {
          if (!susp[p.id]) {
            susp[p.id] = {};
            for (const t of state.players) {
              if (t.id !== p.id) susp[p.id][t.id] = 0;
            }
          }
        }
        state = { ...state, botSuspicion: susp };

        let guard = 0;
        while (state.phase !== 'GAME_OVER' && guard < 20) {
          guard++;
          if (state.phase === 'NIGHT') {
            // Verify every generated bot night action is legal!
            for (const p of state.players.filter((pl) => pl.isAlive)) {
              const act = generateBotNightAction(p, state, rng);
              expect(isValidNightAction(state, p, act)).toBe(true);
            }
            state = resolveNightMulti(state, {}, rng);
          } else if (state.phase === 'MORNING') {
            state = { ...state, phase: 'DAY' };
            generateBotDayMessages(state, rng);
          } else if (state.phase === 'DAY') {
            state = { ...state, phase: 'VOTE' };
          } else if (state.phase === 'VOTE') {
            state = resolveVoteMulti(state, {}, null, rng);
          }
        }

        expect(state.phase).toBe('GAME_OVER');
        expect(state.winner).not.toBeNull();
        wins[state.winner!.faction] = (wins[state.winner!.faction] ?? 0) + 1;
      }
      summary[playerCount] = wins;
    }

    console.log('BOT SIMULATION WIN RATES (100 matches each):', JSON.stringify(summary));
  });
});
