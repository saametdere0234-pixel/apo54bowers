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
}

export interface Projectile {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  distanceTraveled: number;
  active: boolean;
}

export const ARENA_RADIUS_METERS = 7.5; // 15m diameter
export const PIXELS_PER_METER = 40;
export const ARENA_RADIUS_PX = ARENA_RADIUS_METERS * PIXELS_PER_METER;
export const DASH_RADIUS_METERS = 1.5; // 3m diameter DASH ring
export const DASH_RADIUS_PX = DASH_RADIUS_METERS * PIXELS_PER_METER;
export const PROJECTILE_SPEED = 12 * PIXELS_PER_METER; // meters per second
export const PROJECTILE_MAX_RANGE_METERS = 8;
export const PROJECTILE_MAX_RANGE_PX = PROJECTILE_MAX_RANGE_METERS * PIXELS_PER_METER;
export const PLAYER_MAX_HP = 10;
export const PLAYER_MAX_AMMO = 3;
export const SHOT_COOLDOWN_MS = 500;
export const RELOAD_TIME_MS = 1500;
export const DASH_SPEED = 20 * PIXELS_PER_METER; // meters per second
