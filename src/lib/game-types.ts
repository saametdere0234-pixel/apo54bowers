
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
  status: 'waiting' | 'playing';
  playerCount: number;
  isTeamMode?: boolean;
  hostId: string;
  startTime?: number; // Match start timestamp for countdown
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

// Spawn Points at corners
export const SPAWN_POINTS = [
  { x: -ARENA_RADIUS_PX * 0.6, y: -ARENA_RADIUS_PX * 0.6 }, // Top Left
  { x: ARENA_RADIUS_PX * 0.6, y: ARENA_RADIUS_PX * 0.6 },  // Bottom Right
  { x: ARENA_RADIUS_PX * 0.6, y: -ARENA_RADIUS_PX * 0.6 }, // Top Right
  { x: -ARENA_RADIUS_PX * 0.6, y: ARENA_RADIUS_PX * 0.6 }  // Bottom Left
];
