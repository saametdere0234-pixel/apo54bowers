"use client";

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  PlayerState, 
  Projectile, 
  ARENA_RADIUS_PX, 
  INNER_CIRCLE_RADIUS_PX,
  DASH_RADIUS_PX, 
  PLAYER_MAX_HP, 
  PLAYER_MAX_AMMO,
  SHOT_COOLDOWN_MS,
  PROJECTILE_SPEED,
  PROJECTILE_MAX_RANGE_PX,
  DASH_SPEED,
  RELOAD_TIME_MS,
  PLAYER_COLLISION_RADIUS
} from '@/lib/game-types';

interface ArenaCanvasProps {
  localPlayer: PlayerState;
  remotePlayers: PlayerState[];
  onPlayerUpdate: (update: Partial<PlayerState>) => void;
  onEnemyHit: (id: string, damage: number) => void;
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({ 
  localPlayer, 
  remotePlayers, 
  onPlayerUpdate,
  onEnemyHit
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const projectilesRef = useRef<Projectile[]>([]);
  const [lastShotTime, setLastShotTime] = useState(0);
  const [reloadStartTime, setReloadStartTime] = useState(0);
  const [targetDashPos, setTargetDashPos] = useState<{x: number, y: number} | null>(null);
  
  const [isAiming, setIsAiming] = useState(false);
  const [aimAngle, setAimAngle] = useState(0);

  const playerRef = useRef(localPlayer);
  const remotePlayersRef = useRef(remotePlayers);
  const targetDashRef = useRef(targetDashPos);
  const isAimingRef = useRef(false);
  const aimAngleRef = useRef(0);

  useEffect(() => {
    playerRef.current = localPlayer;
  }, [localPlayer]);

  useEffect(() => {
    remotePlayersRef.current = remotePlayers;
  }, [remotePlayers]);

  useEffect(() => {
    targetDashRef.current = targetDashPos;
  }, [targetDashPos]);

  useEffect(() => {
    isAimingRef.current = isAiming;
  }, [isAiming]);

  useEffect(() => {
    aimAngleRef.current = aimAngle;
  }, [aimAngle]);

  const screenToWorld = useCallback((screenX: number, screenY: number) => {
    if (!containerRef.current || !canvasRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    return {
      x: (screenX - rect.left) - centerX + playerRef.current.x,
      y: (screenY - rect.top) - centerY + playerRef.current.y
    };
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const worldPos = screenToWorld(e.clientX, e.clientY);

    const dx = worldPos.x - playerRef.current.x;
    const dy = worldPos.y - playerRef.current.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist <= DASH_RADIUS_PX) {
      setTargetDashPos(worldPos);
    }
  }, [screenToWorld]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const player = playerRef.current;
    
    if (player.ammo <= 0 || player.isReloading) return;
    
    const now = Date.now();
    if (now - lastShotTime < SHOT_COOLDOWN_MS) return;

    setIsAiming(true);
    const worldPos = screenToWorld(e.clientX, e.clientY);
    const angle = Math.atan2(worldPos.y - player.y, worldPos.x - player.x);
    setAimAngle(angle);
    onPlayerUpdate({ angle });
  }, [lastShotTime, screenToWorld, onPlayerUpdate]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0 || !isAimingRef.current) return;

    const player = playerRef.current;
    const now = Date.now();
    const angle = aimAngleRef.current;

    const newProjectile: Projectile = {
      id: Math.random().toString(36).substr(2, 9),
      ownerId: player.id,
      x: player.x,
      y: player.y,
      vx: Math.cos(angle) * PROJECTILE_SPEED,
      vy: Math.sin(angle) * PROJECTILE_SPEED,
      distanceTraveled: 0,
      active: true
    };

    projectilesRef.current.push(newProjectile);
    setLastShotTime(now);
    
    const newAmmo = player.ammo - 1;
    onPlayerUpdate({ ammo: newAmmo, angle });

    if (newAmmo === 0) {
      setReloadStartTime(now);
      onPlayerUpdate({ isReloading: true });
    }

    setIsAiming(false);
  }, [onPlayerUpdate]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const worldPos = screenToWorld(e.clientX, e.clientY);
    const player = playerRef.current;
    const angle = Math.atan2(worldPos.y - player.y, worldPos.x - player.x);
    
    if (isAimingRef.current) {
      setAimAngle(angle);
      onPlayerUpdate({ angle });
    }
  }, [screenToWorld, onPlayerUpdate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const player = playerRef.current;
      if (e.key.toLowerCase() === 'r' && !player.isReloading && player.ammo < PLAYER_MAX_AMMO) {
        setReloadStartTime(Date.now());
        onPlayerUpdate({ isReloading: true });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onPlayerUpdate]);

  useEffect(() => {
    let animationFrameId: number;
    let lastTimestamp = 0;

    const update = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const deltaTime = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;

      const player = playerRef.current;
      const targetDash = targetDashRef.current;

      if (targetDash) {
        const dx = targetDash.x - player.x;
        const dy = targetDash.y - player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 2) {
          onPlayerUpdate({ x: targetDash.x, y: targetDash.y });
          setTargetDashPos(null);
        } else {
          const moveDist = DASH_SPEED * deltaTime;
          const ratio = moveDist / dist;
          const newX = player.x + dx * Math.min(ratio, 1);
          const newY = player.y + dy * Math.min(ratio, 1);
          
          const arenaDist = Math.sqrt(newX * newX + newY * newY);
          if (arenaDist < ARENA_RADIUS_PX) {
             onPlayerUpdate({ x: newX, y: newY });
          } else {
             setTargetDashPos(null);
          }
        }
      }

      if (player.isReloading) {
        if (Date.now() - reloadStartTime >= RELOAD_TIME_MS) {
          onPlayerUpdate({ isReloading: false, ammo: PLAYER_MAX_AMMO });
        }
      }

      projectilesRef.current = projectilesRef.current.map(p => {
        if (!p.active) return p;
        const dx = p.vx * deltaTime;
        const dy = p.vy * deltaTime;
        const stepDist = Math.sqrt(dx * dx + dy * dy);
        const newDist = p.distanceTraveled + stepDist;
        
        if (newDist > PROJECTILE_MAX_RANGE_PX) return { ...p, active: false };

        const nextX = p.x + dx;
        const nextY = p.y + dy;

        if (Math.sqrt(nextX * nextX + nextY * nextY) > ARENA_RADIUS_PX) {
          return { ...p, active: false };
        }

        // Hit Detection
        let isHit = false;
        remotePlayersRef.current.forEach(rp => {
          if (isHit || rp.hp <= 0) return;
          const distToEnemy = Math.sqrt(Math.pow(nextX - rp.x, 2) + Math.pow(nextY - rp.y, 2));
          if (distToEnemy < PLAYER_COLLISION_RADIUS) {
            isHit = true;
            // Double damage check: is the enemy inside the inner circle?
            const enemyDistFromCenter = Math.sqrt(rp.x * rp.x + rp.y * rp.y);
            const damage = enemyDistFromCenter <= INNER_CIRCLE_RADIUS_PX ? 2 : 1;
            onEnemyHit(rp.id, damage);
          }
        });

        if (isHit) return { ...p, active: false };

        return { ...p, x: nextX, y: nextY, distanceTraveled: newDist };
      }).filter(p => p.active);

      render();
      animationFrameId = requestAnimationFrame(update);
    };

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const player = playerRef.current;
      const remotes = remotePlayersRef.current;

      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        if (canvas.width !== rect.width || canvas.height !== rect.height) {
          canvas.width = rect.width;
          canvas.height = rect.height;
        }
      }

      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(centerX - player.x, centerY - player.y);

      // Arena Floor
      ctx.beginPath();
      ctx.arc(0, 0, ARENA_RADIUS_PX, 0, Math.PI * 2);
      ctx.fillStyle = '#120a12';
      ctx.fill();
      
      // Radial glow on arena edge
      const gradient = ctx.createRadialGradient(0, 0, ARENA_RADIUS_PX * 0.8, 0, 0, ARENA_RADIUS_PX);
      gradient.addColorStop(0, 'rgba(251, 161, 255, 0)');
      gradient.addColorStop(1, 'rgba(251, 161, 255, 0.15)');
      ctx.fillStyle = gradient;
      ctx.fill();

      // Grid Lines
      ctx.strokeStyle = 'rgba(251, 161, 255, 0.04)';
      ctx.lineWidth = 1;
      const gridSize = 60;
      for (let i = -ARENA_RADIUS_PX; i <= ARENA_RADIUS_PX; i += gridSize) {
        ctx.beginPath();
        ctx.moveTo(i, -ARENA_RADIUS_PX);
        ctx.lineTo(i, ARENA_RADIUS_PX);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-ARENA_RADIUS_PX, i);
        ctx.lineTo(ARENA_RADIUS_PX, i);
        ctx.stroke();
      }

      // Inner Circle (Double Damage Zone)
      ctx.beginPath();
      ctx.arc(0, 0, INNER_CIRCLE_RADIUS_PX, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 161, 255, 0.3)';
      ctx.setLineDash([10, 10]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      
      // Label for inner circle
      ctx.font = '10px Space Grotesk';
      ctx.fillStyle = 'rgba(251, 161, 255, 0.4)';
      ctx.textAlign = 'center';
      ctx.fillText("CRITICAL RESONANCE ZONE (2X DAMAGE)", 0, -INNER_CIRCLE_RADIUS_PX - 10);

      // Arena Boundary
      ctx.beginPath();
      ctx.arc(0, 0, ARENA_RADIUS_PX, 0, Math.PI * 2);
      ctx.strokeStyle = '#FBA1FF';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#FBA1FF';
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Trajectory
      if (isAimingRef.current) {
        ctx.beginPath();
        ctx.setLineDash([8, 8]);
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(
          player.x + Math.cos(aimAngleRef.current) * PROJECTILE_MAX_RANGE_PX,
          player.y + Math.sin(aimAngleRef.current) * PROJECTILE_MAX_RANGE_PX
        );
        ctx.strokeStyle = 'rgba(251, 161, 255, 0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Dash Range
      ctx.beginPath();
      ctx.setLineDash([4, 12]);
      ctx.arc(player.x, player.y, DASH_RADIUS_PX, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 161, 255, 0.2)';
      ctx.stroke();
      ctx.setLineDash([]);

      // Projectiles
      projectilesRef.current.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#FBA1FF';
        ctx.fill();
        
        // Trail
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
        ctx.strokeStyle = 'rgba(251, 161, 255, 0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.shadowBlur = 0;
      });

      remotes.forEach(p => {
        if (p.hp > 0) {
          drawPlayer(ctx, p.x, p.y, p.nickname, false, p.angle, p.hp);
        }
      });

      drawPlayer(ctx, player.x, player.y, player.nickname, true, player.angle, player.hp);

      ctx.restore();
    };

    const drawPlayer = (ctx: CanvasRenderingContext2D, x: number, y: number, name: string, isLocal: boolean, angle: number, hp: number) => {
      const radius = 18;
      const primaryColor = isLocal ? '#FBA1FF' : '#2C1AF2';
      
      // Outer Glow
      ctx.shadowBlur = 25;
      ctx.shadowColor = primaryColor;

      // "Mana Core" shape (Hexagon-ish)
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 + Date.now() / 1000;
        const px = x + Math.cos(a) * radius;
        const py = y + Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = primaryColor;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Inner Diamond
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI * 2) / 4 - Date.now() / 500;
        const px = x + Math.cos(a) * (radius * 0.5);
        const py = y + Math.sin(a) * (radius * 0.5);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Aim Indicator
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(radius + 2, -4);
      ctx.lineTo(radius + 14, 0);
      ctx.lineTo(radius + 2, 4);
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#ffffff';
      ctx.fill();
      ctx.restore();

      // HP Bar (Stylized)
      const hpBarW = 40;
      const hpBarH = 4;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(x - hpBarW / 2, y - radius - 20, hpBarW, hpBarH);
      
      const hpRatio = Math.max(0, hp / PLAYER_MAX_HP);
      ctx.fillStyle = isLocal ? '#FBA1FF' : '#ff3333';
      ctx.fillRect(x - hpBarW / 2, y - radius - 20, hpBarW * hpRatio, hpBarH);
      
      // Name
      ctx.font = 'bold 10px Space Grotesk';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(name.toUpperCase(), x, y - radius - 28);
    };

    animationFrameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animationFrameId);
  }, [reloadStartTime, onPlayerUpdate, onEnemyHit]);

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-full bg-[#120a12] cursor-crosshair"
      onContextMenu={handleContextMenu}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseMove={handleMouseMove}
    >
      <canvas 
        ref={canvasRef}
        className="block w-full h-full"
      />
    </div>
  );
};
