
export interface PlayerState {
  id: string;
  nickname: string;
  x: number;
  y: number;
  hp: number;
  ammo: number;
  isReloading: boolean;
  lastUpdated: number;
  angle: number; // View angle in radians
  color?: string; // Hex color for the player
  team?: 'red' | 'blue';
}

export interface RoomData {
  id: string;
  name: string;
  maxPlayers: number;
  status: 'waiting' | 'playing' | 'round-over' | 'game-over';
  playerCount: number;
  isTeamMode?: boolean;
  hostId: string;
  startTime?: number; // Match start timestamp for countdown
  roundStartTime?: number; // Start of the current 30s round
  roundWins?: Record<string, number>; // Wins per playerId or team name
  draws?: number;
  lastWinner?: string; // ID of winner or "draw"
  matchWinner?: string; // ID of match winner or "draw"
}

export interface Projectile {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  startTime: number; // For synchronization
  color: string; // Fired arrows match the player's color
  distanceTraveled: number;
  active: boolean;
}

export interface CombatHit {
  id: string;
  x: number;
  y: number;
  value: number;
  timestamp: number;
}

export const ARENA_RADIUS_METERS = 7.5; // 15m diameter
export const PIXELS_PER_METER = 40;
export const ARENA_RADIUS_PX = ARENA_RADIUS_METERS * PIXELS_PER_METER;

// Dash range adjusted to 2.5m radius (5m total diameter)
export const DASH_RADIUS_METERS = 2.5; 
export const DASH_RADIUS_PX = DASH_RADIUS_METERS * PIXELS_PER_METER;

export const PROJECTILE_MAX_RANGE_METERS = 8;
export const PROJECTILE_MAX_RANGE_PX = PROJECTILE_MAX_RANGE_METERS * PIXELS_PER_METER;

// Speed set so it travels PROJECTILE_MAX_RANGE_METERS in exactly 1 second
export const PROJECTILE_SPEED = PROJECTILE_MAX_RANGE_METERS * PIXELS_PER_METER; 

export const PLAYER_MAX_HP = 10;
export const PLAYER_MAX_AMMO = 3;
export const SHOT_COOLDOWN_MS = 500;
export const RELOAD_TIME_MS = 1500;
export const DASH_SPEED = 20 * PIXELS_PER_METER; // meters per second
export const PLAYER_COLLISION_RADIUS = 20;

export const ROUND_DURATION_MS = 60000;
export const WINS_TO_VICTORY = 3;
export const DRAWS_TO_END = 3;

// Spawn points moved inward (r * 0.55 instead of 0.707)
const SPAWN_DIST = ARENA_RADIUS_PX * 0.55;
export const SPAWN_POINTS = [
  { x: -SPAWN_DIST, y: -SPAWN_DIST }, // Top Left
  { x: SPAWN_DIST, y: SPAWN_DIST },   // Bottom Right
  { x: SPAWN_DIST, y: -SPAWN_DIST },  // Top Right
  { x: -SPAWN_DIST, y: SPAWN_DIST }   // Bottom Left
];
