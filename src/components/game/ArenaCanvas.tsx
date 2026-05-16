"use client";

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  PlayerState, 
  Projectile, 
  ARENA_RADIUS_PX, 
  DASH_RADIUS_PX, 
  PLAYER_MAX_HP, 
  PLAYER_MAX_AMMO,
  SHOT_COOLDOWN_MS,
  RELOAD_TIME_MS,
  PROJECTILE_SPEED,
  PROJECTILE_MAX_RANGE_PX,
  DASH_SPEED,
  PIXELS_PER_METER
} from '@/lib/game-types';

interface ArenaCanvasProps {
  localPlayer: PlayerState;
  remotePlayers: PlayerState[];
  onPlayerUpdate: (update: Partial<PlayerState>) => void;
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({ 
  localPlayer, 
  remotePlayers, 
  onPlayerUpdate 
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [projectiles, setProjectiles] = useState<Projectile[]>([]);
  const [lastShotTime, setLastShotTime] = useState(0);
  const [reloadStartTime, setReloadStartTime] = useState(0);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [targetDashPos, setTargetDashPos] = useState<{x: number, y: number} | null>(null);

  const dashRadius = DASH_RADIUS_PX;

  // Handle Input: Right Click for Dash
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const clickX = e.clientX - rect.left - centerX;
    const clickY = e.clientY - rect.top - centerY;

    // Check distance from player
    const dist = Math.sqrt(Math.pow(clickX - localPlayer.x, 2) + Math.pow(clickY - localPlayer.y, 2));

    if (dist <= dashRadius) {
      setTargetDashPos({ x: clickX, y: clickY });
    }
  }, [localPlayer.x, localPlayer.y, dashRadius]);

  // Handle Input: Left Click for Shot
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only Left Click
    if (localPlayer.ammo <= 0 || localPlayer.isReloading) return;
    
    const now = Date.now();
    if (now - lastShotTime < SHOT_COOLDOWN_MS) return;

    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const targetX = e.clientX - rect.left - centerX;
    const targetY = e.clientY - rect.top - centerY;

    const dx = targetX - localPlayer.x;
    const dy = targetY - localPlayer.y;
    const angle = Math.atan2(dy, dx);

    const newProjectile: Projectile = {
      id: Math.random().toString(36).substr(2, 9),
      ownerId: localPlayer.id,
      x: localPlayer.x,
      y: localPlayer.y,
      vx: Math.cos(angle) * PROJECTILE_SPEED,
      vy: Math.sin(angle) * PROJECTILE_SPEED,
      distanceTraveled: 0,
      active: true
    };

    setProjectiles(prev => [...prev, newProjectile]);
    setLastShotTime(now);
    
    const newAmmo = localPlayer.ammo - 1;
    onPlayerUpdate({ ammo: newAmmo, angle });

    if (newAmmo === 0) {
      setReloadStartTime(now);
      onPlayerUpdate({ isReloading: true });
    }
  }, [localPlayer, lastShotTime, onPlayerUpdate]);

  // Handle Keyboard: R for Manual Reload
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r' && !localPlayer.isReloading && localPlayer.ammo < PLAYER_MAX_AMMO) {
        setReloadStartTime(Date.now());
        onPlayerUpdate({ isReloading: true });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [localPlayer.isReloading, localPlayer.ammo, onPlayerUpdate]);

  // Game Loop
  useEffect(() => {
    let animationFrameId: number;
    let lastTimestamp = 0;

    const update = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const deltaTime = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;

      // Update Dash Movement
      if (targetDashPos) {
        const dx = targetDashPos.x - localPlayer.x;
        const dy = targetDashPos.y - localPlayer.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 2) {
          onPlayerUpdate({ x: targetDashPos.x, y: targetDashPos.y });
          setTargetDashPos(null);
        } else {
          const moveDist = DASH_SPEED * deltaTime;
          const ratio = moveDist / dist;
          const newX = localPlayer.x + dx * Math.min(ratio, 1);
          const newY = localPlayer.y + dy * Math.min(ratio, 1);
          
          // Constrain to Arena
          const arenaDist = Math.sqrt(newX * newX + newY * newY);
          if (arenaDist < ARENA_RADIUS_PX) {
             onPlayerUpdate({ x: newX, y: newY });
          } else {
             setTargetDashPos(null);
          }
        }
      }

      // Update Reload
      if (localPlayer.isReloading) {
        if (Date.now() - reloadStartTime >= RELOAD_TIME_MS) {
          onPlayerUpdate({ isReloading: false, ammo: PLAYER_MAX_AMMO });
        }
      }

      // Update Projectiles
      setProjectiles(prev => prev.map(p => {
        if (!p.active) return p;
        const dx = p.vx * deltaTime;
        const dy = p.vy * deltaTime;
        const newDist = p.distanceTraveled + Math.sqrt(dx * dx + dy * dy);
        
        if (newDist > PROJECTILE_MAX_RANGE_PX) {
          return { ...p, active: false };
        }

        const nextX = p.x + dx;
        const nextY = p.y + dy;

        // Check Arena Bounds
        if (Math.sqrt(nextX * nextX + nextY * nextY) > ARENA_RADIUS_PX) {
          return { ...p, active: false };
        }

        // Simple collision detection (in a real app, this would be server-side or more robust)
        // Check collisions with remote players locally just for visual feedback or simple p2p hit events
        // Since we are simulating, we'll just move them.

        return { ...p, x: nextX, y: nextY, distanceTraveled: newDist };
      }).filter(p => p.active));

      render();
      animationFrameId = requestAnimationFrame(update);
    };

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw Arena Background
      ctx.beginPath();
      ctx.arc(centerX, centerY, ARENA_RADIUS_PX, 0, Math.PI * 2);
      ctx.fillStyle = '#282029';
      ctx.fill();
      ctx.strokeStyle = '#FBA1FF';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Grid Pattern
      ctx.strokeStyle = 'rgba(251, 161, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let i = -ARENA_RADIUS_PX; i < ARENA_RADIUS_PX; i += 40) {
        ctx.beginPath();
        ctx.moveTo(centerX + i, centerY - Math.sqrt(ARENA_RADIUS_PX**2 - i**2));
        ctx.lineTo(centerX + i, centerY + Math.sqrt(ARENA_RADIUS_PX**2 - i**2));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(centerX - Math.sqrt(ARENA_RADIUS_PX**2 - i**2), centerY + i);
        ctx.lineTo(centerX + Math.sqrt(ARENA_RADIUS_PX**2 - i**2), centerY + i);
        ctx.stroke();
      }

      // Draw Dash Ring for Local Player
      ctx.beginPath();
      ctx.setLineDash([5, 5]);
      ctx.arc(centerX + localPlayer.x, centerY + localPlayer.y, dashRadius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 161, 255, 0.4)';
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Projectiles
      projectiles.forEach(p => {
        ctx.beginPath();
        ctx.arc(centerX + p.x, centerY + p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#FBA1FF';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#FBA1FF';
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // Draw Remote Players
      remotePlayers.forEach(p => {
        drawPlayer(ctx, centerX + p.x, centerY + p.y, p.nickname, false, p.angle, p.hp);
      });

      // Draw Local Player
      drawPlayer(ctx, centerX + localPlayer.x, centerY + localPlayer.y, localPlayer.nickname, true, localPlayer.angle, localPlayer.hp);
    };

    const drawPlayer = (ctx: CanvasRenderingContext2D, x: number, y: number, name: string, isLocal: boolean, angle: number, hp: number) => {
      const radius = 16;
      
      // Shadow/Glow
      ctx.shadowBlur = 15;
      ctx.shadowColor = isLocal ? '#FBA1FF' : '#2C1AF2';

      // Body
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = isLocal ? '#FBA1FF' : '#2C1AF2';
      ctx.fill();
      ctx.shadowBlur = 0;

      // Facing Direction (Eyes/Arrow Pointer)
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(radius - 4, -4);
      ctx.lineTo(radius + 4, 0);
      ctx.lineTo(radius - 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();

      // HP Bar Mini
      const hpBarW = 40;
      const hpBarH = 4;
      ctx.fillStyle = '#282029';
      ctx.fillRect(x - hpBarW / 2, y - radius - 15, hpBarW, hpBarH);
      ctx.fillStyle = isLocal ? '#FBA1FF' : '#ff4b4b';
      ctx.fillRect(x - hpBarW / 2, y - radius - 15, hpBarW * (hp / PLAYER_MAX_HP), hpBarH);

      // Name
      ctx.font = 'bold 12px Space Grotesk';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(name, x, y - radius - 20);
    };

    animationFrameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animationFrameId);
  }, [localPlayer, remotePlayers, onPlayerUpdate, projectiles, targetDashPos, reloadStartTime]);

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center bg-background"
      onContextMenu={handleContextMenu}
      onMouseDown={handleMouseDown}
      onMouseMove={(e) => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        }
      }}
    >
      <canvas 
        ref={canvasRef}
        width={800}
        height={800}
        className="max-w-full max-h-full"
      />
    </div>
  );
};
