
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
  DASH_SPEED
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
  const [targetDashPos, setTargetDashPos] = useState<{x: number, y: number} | null>(null);

  // Use refs for values needed in the high-frequency game loop to avoid re-creating the loop
  const playerRef = useRef(localPlayer);
  const remotePlayersRef = useRef(remotePlayers);
  const targetDashRef = useRef(targetDashPos);

  useEffect(() => {
    playerRef.current = localPlayer;
  }, [localPlayer]);

  useEffect(() => {
    remotePlayersRef.current = remotePlayers;
  }, [remotePlayers]);

  useEffect(() => {
    targetDashRef.current = targetDashPos;
  }, [targetDashPos]);

  // Convert screen coordinates to world coordinates
  const screenToWorld = useCallback((screenX: number, screenY: number) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    // In follow camera: World = Screen - Center + Player
    return {
      x: (screenX - rect.left) - centerX + playerRef.current.x,
      y: (screenY - rect.top) - centerY + playerRef.current.y
    };
  }, []);

  // Handle Input: Right Click for Dash
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const worldPos = screenToWorld(e.clientX, e.clientY);

    // Check distance from player for dash validation
    const dx = worldPos.x - playerRef.current.x;
    const dy = worldPos.y - playerRef.current.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist <= DASH_RADIUS_PX) {
      setTargetDashPos(worldPos);
    }
  }, [screenToWorld]);

  // Handle Input: Left Click for Shot
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const player = playerRef.current;
    
    if (player.ammo <= 0 || player.isReloading) return;
    
    const now = Date.now();
    if (now - lastShotTime < SHOT_COOLDOWN_MS) return;

    const worldPos = screenToWorld(e.clientX, e.clientY);
    const dx = worldPos.x - player.x;
    const dy = worldPos.y - player.y;
    const angle = Math.atan2(dy, dx);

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

    setProjectiles(prev => [...prev, newProjectile]);
    setLastShotTime(now);
    
    const newAmmo = player.ammo - 1;
    onPlayerUpdate({ ammo: newAmmo, angle });

    if (newAmmo === 0) {
      setReloadStartTime(now);
      onPlayerUpdate({ isReloading: true });
    }
  }, [lastShotTime, onPlayerUpdate, screenToWorld]);

  // Keyboard: R for Manual Reload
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

  // Game Loop
  useEffect(() => {
    let animationFrameId: number;
    let lastTimestamp = 0;

    const update = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const deltaTime = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;

      const player = playerRef.current;
      const targetDash = targetDashRef.current;

      // Update Dash Movement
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

      // Update Reload
      if (player.isReloading) {
        if (Date.now() - reloadStartTime >= RELOAD_TIME_MS) {
          onPlayerUpdate({ isReloading: false, ammo: PLAYER_MAX_AMMO });
        }
      }

      // Update Projectiles (Local visual state)
      setProjectiles(prev => prev.map(p => {
        if (!p.active) return p;
        const dx = p.vx * deltaTime;
        const dy = p.vy * deltaTime;
        const newDist = p.distanceTraveled + Math.sqrt(dx * dx + dy * dy);
        
        if (newDist > PROJECTILE_MAX_RANGE_PX) return { ...p, active: false };

        const nextX = p.x + dx;
        const nextY = p.y + dy;

        if (Math.sqrt(nextX * nextX + nextY * nextY) > ARENA_RADIUS_PX) {
          return { ...p, active: false };
        }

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

      const player = playerRef.current;
      const remotes = remotePlayersRef.current;

      // Dynamic Canvas Sizing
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

      // --- APPLY FOLLOW CAMERA ---
      ctx.save();
      ctx.translate(centerX - player.x, centerY - player.y);

      // Draw Arena Background
      ctx.beginPath();
      ctx.arc(0, 0, ARENA_RADIUS_PX, 0, Math.PI * 2);
      ctx.fillStyle = '#1a141a';
      ctx.fill();
      ctx.strokeStyle = '#FBA1FF';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Grid Pattern
      ctx.strokeStyle = 'rgba(251, 161, 255, 0.05)';
      ctx.lineWidth = 1;
      const gridSize = 80;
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

      // Draw Dash Ring for Local Player
      ctx.beginPath();
      ctx.setLineDash([5, 5]);
      ctx.arc(player.x, player.y, DASH_RADIUS_PX, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 161, 255, 0.3)';
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Projectiles
      projectiles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#FBA1FF';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#FBA1FF';
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // Draw Remote Players
      remotes.forEach(p => {
        drawPlayer(ctx, p.x, p.y, p.nickname, false, p.angle, p.hp);
      });

      // Draw Local Player
      drawPlayer(ctx, player.x, player.y, player.nickname, true, player.angle, player.hp);

      ctx.restore();
    };

    const drawPlayer = (ctx: CanvasRenderingContext2D, x: number, y: number, name: string, isLocal: boolean, angle: number, hp: number) => {
      const radius = 16;
      
      ctx.shadowBlur = 20;
      ctx.shadowColor = isLocal ? '#FBA1FF' : '#2C1AF2';

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = isLocal ? '#FBA1FF' : '#2C1AF2';
      ctx.fill();
      ctx.shadowBlur = 0;

      // Pointer
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(radius - 2, -5);
      ctx.lineTo(radius + 8, 0);
      ctx.lineTo(radius - 2, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();

      // HP Bar
      const hpBarW = 44;
      const hpBarH = 5;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - hpBarW / 2, y - radius - 18, hpBarW, hpBarH);
      ctx.fillStyle = isLocal ? '#FBA1FF' : '#ff4b4b';
      ctx.fillRect(x - hpBarW / 2, y - radius - 18, hpBarW * (hp / PLAYER_MAX_HP), hpBarH);

      // Name
      ctx.font = 'bold 13px Space Grotesk';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(name, x, y - radius - 25);
    };

    animationFrameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animationFrameId);
  }, [reloadStartTime, onPlayerUpdate]); // Only depend on state that starts/ends timers

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-full bg-[#120c12] cursor-crosshair"
      onContextMenu={handleContextMenu}
      onMouseDown={handleMouseDown}
    >
      <canvas 
        ref={canvasRef}
        className="block w-full h-full"
      />
    </div>
  );
};
