import { describe, expect, it } from 'vitest';
import { getVisibleRoleForPlayer } from './roleVisibility';
import { GamePhase, Player, RoleId } from '../types/game';

function mkPlayer(
  overrides: Partial<Pick<Player, 'id' | 'isAlive' | 'roleId'>> = {}
): Pick<Player, 'id' | 'isAlive' | 'roleId'> {
  return {
    id: 'p2',
    roleId: 'dalang_fraud',
    isAlive: true,
    ...overrides,
  };
}

describe('Avatar Role Secrecy (getVisibleRoleForPlayer)', () => {
  const activePhases: GamePhase[] = ['NIGHT', 'MORNING', 'DAY', 'VOTE'];

  it('always reveals the local player own role avatar', () => {
    for (const phase of activePhases) {
      expect(
        getVisibleRoleForPlayer({
          player: mkPlayer({ id: 'p1', roleId: 'auditor_internal', isAlive: true }),
          localPlayerId: 'p1',
          humanRoleId: 'auditor_internal',
          phase,
        })
      ).toBe('auditor_internal');
    }
  });

  it('hides every alive other player role from PUTIH and NETRAL viewers during active phases', () => {
    const viewerRoles: RoleId[] = [
      'auditor_internal',
      'staff_pajak',
      'kasir_utama',
      'kepala_gudang',
      'hrd_kepatuhan',
      'karyawan',
      'konsultan_eksternal',
      'petugas_pajak_independen',
    ];
    const targetRoles: RoleId[] = [
      'auditor_internal',
      'dalang_fraud',
      'orang_dalam',
      'konsultan_eksternal',
      'petugas_pajak_independen',
    ];

    for (const phase of activePhases) {
      for (const humanRoleId of viewerRoles) {
        for (const targetRole of targetRoles) {
          expect(
            getVisibleRoleForPlayer({
              player: mkPlayer({ id: 'p2', roleId: targetRole, isAlive: true }),
              localPlayerId: 'p1',
              humanRoleId,
              phase,
            })
          ).toBeNull();
        }
      }
    }
  });

  it('allows HITAM teammates to see each other, but never PUTIH or NETRAL players', () => {
    expect(
      getVisibleRoleForPlayer({
        player: mkPlayer({ id: 'p9', roleId: 'orang_dalam', isAlive: true }),
        localPlayerId: 'p1',
        humanRoleId: 'dalang_fraud',
        phase: 'DAY',
      })
    ).toBe('orang_dalam');

    expect(
      getVisibleRoleForPlayer({
        player: mkPlayer({ id: 'p3', roleId: 'auditor_internal', isAlive: true }),
        localPlayerId: 'p1',
        humanRoleId: 'dalang_fraud',
        phase: 'DAY',
      })
    ).toBeNull();

    expect(
      getVisibleRoleForPlayer({
        player: mkPlayer({ id: 'p4', roleId: 'konsultan_eksternal', isAlive: true }),
        localPlayerId: 'p1',
        humanRoleId: 'orang_dalam',
        phase: 'NIGHT',
      })
    ).toBeNull();
  });

  it('reveals fired (dead) players and all players at GAME_OVER', () => {
    expect(
      getVisibleRoleForPlayer({
        player: mkPlayer({ id: 'p2', roleId: 'dalang_fraud', isAlive: false }),
        localPlayerId: 'p1',
        humanRoleId: 'karyawan',
        phase: 'DAY',
      })
    ).toBe('dalang_fraud');

    expect(
      getVisibleRoleForPlayer({
        player: mkPlayer({ id: 'p2', roleId: 'dalang_fraud', isAlive: true }),
        localPlayerId: 'p1',
        humanRoleId: 'karyawan',
        phase: 'GAME_OVER',
      })
    ).toBe('dalang_fraud');
  });

  it('never leaks when multiplayer guest state sends roleId="hidden"', () => {
    for (const phase of [...activePhases, 'GAME_OVER'] as GamePhase[]) {
      expect(
        getVisibleRoleForPlayer({
          player: mkPlayer({ id: 'p2', roleId: 'hidden', isAlive: true }),
          localPlayerId: 'p1',
          humanRoleId: 'dalang_fraud',
          phase,
        })
      ).toBeNull();
    }
  });
});
