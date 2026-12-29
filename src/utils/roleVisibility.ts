import { ROLES } from '../data/roles';
import { GamePhase, Player, RoleId } from '../types/game';

export interface RoleVisibilityParams {
  player: Pick<Player, 'id' | 'isAlive' | 'roleId'>;
  localPlayerId: string;
  humanRoleId: RoleId;
  phase: GamePhase;
}

/**
 * Returns true strictly when the local viewer is legitimately allowed to know
 * the target player's role under current game rules:
 * - local player's own role
 * - fired (dead) players whose role is revealed
 * - GAME_OVER phase
 * - Koruptor (HITAM) teammates seeing each other
 * Never returns true if player.roleId is 'hidden' (sanitized multiplayer guest state).
 */
export function canViewerSeePlayerRole({
  player,
  localPlayerId,
  humanRoleId,
  phase,
}: RoleVisibilityParams): boolean {
  if (player.roleId === 'hidden') return false;
  const targetRole = ROLES[player.roleId];
  if (!targetRole) return false;
  const isMe = player.id === localPlayerId;
  const viewerFaction = ROLES[humanRoleId].faction;
  return Boolean(
    isMe ||
      !player.isAlive ||
      phase === 'GAME_OVER' ||
      (viewerFaction === 'HITAM' && targetRole.faction === 'HITAM')
  );
}

/**
 * Returns the RoleId to render as an avatar for this player, or null when
 * the neutral mystery avatar must be shown.
 */
export function getVisibleRoleForPlayer(params: RoleVisibilityParams): RoleId | null {
  if (!canViewerSeePlayerRole(params)) return null;
  return params.player.roleId === 'hidden' ? null : params.player.roleId;
}
