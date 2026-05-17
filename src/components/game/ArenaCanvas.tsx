
"use client";

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  PlayerState, 
  Projectile, 
  CombatHit,
  ARENA_RADIUS_PX, 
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
import { useDatabase } from '@/firebase';
import { ref, onChildAdded, onChildRemoved } from 'firebase/database';
import { Button } from '@/components/ui/button';

interface DamageIndicator {
  id: string;
  x: number;
  y: number;
  value: number;
  life: number; // 1 to 0
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
}

interface ArenaCanvasProps {
  roomId: string;
  localPlayer: PlayerState;
  remotePlayers: PlayerState[];
  reloadStartTime: number;
  isMenuOpen: boolean;
  onPlayerUpdate: (update: Partial<PlayerState>) => void;
  onShoot: (projectile: Omit<Projectile, 'id' | 'distanceTraveled' | 'active'>) => void;
  onEnemyHit: (id: string, damage: number, projectileId: string, x: number, y: number) => void;
  isTeamMode?: boolean;
  matchStartTime?: number;
  roomStatus?: string;
  lastWinner?: string;
  matchWinner?: string;
  onResetToLobby: () => void;
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({ 
  roomId,
  localPlayer, 
  remotePlayers, 
  reloadStartTime,
  isMenuOpen,
  onPlayerUpdate,
  onShoot,
  onEnemyHit,
  isTeamMode,
  matchStartTime,
  roomStatus,
  lastWinner,
  matchWinner,
  onResetToLobby
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const db = useDatabase();
  
  const projectilesRef = useRef<Projectile[]>([]);
  const indicatorsRef = useRef<DamageIndicator[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const playerDeathHandledRef = useRef<Record<string, boolean>>({});
  
  const [lastShotTime, setLastShotTime] = useState(0);
  const [targetDashPos, setTargetDashPos] = useState<{x: number, y: number} | null>(null);
  
  const [isAiming, setIsAiming] = useState(false);
  const [aimAngle, setAimAngle] = useState(0);

  const playerRef = useRef(localPlayer);
  const remotePlayersRef = useRef(remotePlayers);
  const targetDashRef = useRef(targetDashPos);
  const isAimingRef = useRef(false);
  const aimAngleRef = useRef(0);
  const isMenuOpenRef = useRef(isMenuOpen);
  const matchStartTimeRef = useRef(matchStartTime);
  const roomStatusRef = useRef(roomStatus);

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

  useEffect(() => {
    isMenuOpenRef.current = isMenuOpen;
  }, [isMenuOpen]);

  useEffect(() => {
    matchStartTimeRef.current = matchStartTime;
  }, [matchStartTime]);

  useEffect(() => {
    roomStatusRef.current = roomStatus;
  }, [roomStatus]);

  useEffect(() => {
    if (!roomId) return;
    const hitsRef = ref(db, `rooms/${roomId}/hits`);
    
    const unsubAdded = onChildAdded(hitsRef, (snapshot) => {
      const hit = snapshot.val() as CombatHit;
      if (Date.now() - hit.timestamp < 5000) {
        indicatorsRef.current.push({
          id: hit.id,
          x: hit.x,
          y: hit.y - 30,
          value: hit.value,
          life: 1
        });
      }
    });

    return () => unsubAdded();
  }, [roomId, db]);

  useEffect(() => {
    if (!roomId) return;
    const roomProjRef = ref(db, `rooms/${roomId}/projectiles`);
    
    const unsubAdded = onChildAdded(roomProjRef, (snapshot) => {
      const p = snapshot.val() as Projectile;
      if (!projectilesRef.current.find(existing => existing.id === p.id)) {
        projectilesRef.current.push({
          ...p,
          active: true,
          distanceTraveled: 0
        });
      }
    });

    const unsubRemoved = onChildRemoved(roomProjRef, (snapshot) => {
      const pId = snapshot.key;
      projectilesRef.current = projectilesRef.current.filter(p => p.id !== pId);
    });

    return () => {
      unsubAdded();
      unsubRemoved();
    };
  }, [roomId, db]);

  const spawnSmokeParticles = useCallback((x: number, y: number) => {
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 60 + 20;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        size: Math.random() * 15 + 10,
        color: `rgba(158, 158, 158, ${0.5 + Math.random() * 0.3})`
      });
    }
  }, []);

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

  const isLocked = useCallback(() => {
    if (isMenuOpenRef.current) return true;
    if (roomStatusRef.current !== 'playing') return true;
    if (matchStartTimeRef.current && Date.now() < matchStartTimeRef.current) return true;
    return false;
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (isLocked() || playerRef.current.hp <= 0) return;
    const worldPos = screenToWorld(e.clientX, e.clientY);
    const dx = worldPos.x - playerRef.current.x;
    const dy = worldPos.y - playerRef.current.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist <= DASH_RADIUS_PX) {
      setTargetDashPos(worldPos);
    } else {
      const angle = Math.atan2(dy, dx);
      setTargetDashPos({
        x: playerRef.current.x + Math.cos(angle) * DASH_RADIUS_PX,
        y: playerRef.current.y + Math.sin(angle) * DASH_RADIUS_PX
      });
    }
  }, [screenToWorld, isLocked]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (isLocked() || e.button !== 0 || playerRef.current.hp <= 0) return;
    const player = playerRef.current;
    if (player.ammo <= 0 || player.isReloading) return;
    
    const now = Date.now();
    if (now - lastShotTime < SHOT_COOLDOWN_MS) return;

    setIsAiming(true);
    const worldPos = screenToWorld(e.clientX, e.clientY);
    const angle = Math.atan2(worldPos.y - player.y, worldPos.x - player.x);
    setAimAngle(angle);
    onPlayerUpdate({ angle });
  }, [lastShotTime, screenToWorld, onPlayerUpdate, isLocked]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (isLocked() || e.button !== 0 || !isAimingRef.current) return;

    const player = playerRef.current;
    const now = Date.now();
    const angle = aimAngleRef.current;

    onShoot({
      ownerId: player.id,
      x: player.x,
      y: player.y,
      vx: Math.cos(angle) * PROJECTILE_SPEED,
      vy: Math.sin(angle) * PROJECTILE_SPEED,
      startTime: now,
      color: player.color || '#FFEB3B'
    });

    setLastShotTime(now);
    const newAmmo = player.ammo - 1;
    onPlayerUpdate({ ammo: newAmmo, angle });

    if (newAmmo === 0) {
      onPlayerUpdate({ isReloading: true });
    }

    setIsAiming(false);
  }, [onShoot, onPlayerUpdate, isLocked]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isLocked() || playerRef.current.hp <= 0) return;
    const worldPos = screenToWorld(e.clientX, e.clientY);
    const player = playerRef.current;
    const angle = Math.atan2(worldPos.y - player.y, worldPos.x - player.x);
    
    if (isAimingRef.current) {
      setAimAngle(angle);
      onPlayerUpdate({ angle });
    }
  }, [screenToWorld, onPlayerUpdate, isLocked]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isLocked()) return;
      const player = playerRef.current;
      if (player.hp <= 0) return;
      if (e.key.toLowerCase() === 'r' && !player.isReloading && player.ammo < PLAYER_MAX_AMMO) {
        onPlayerUpdate({ isReloading: true });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onPlayerUpdate, isLocked]);

  useEffect(() => {
    let animationFrameId: number;
    let lastTimestamp = 0;

    const update = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const deltaTime = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;

      const player = playerRef.current;

      // Handle Death Effects for all players
      const allPlayers = [playerRef.current, ...remotePlayersRef.current];
      allPlayers.forEach(p => {
        if (p.hp <= 0 && !playerDeathHandledRef.current[p.id]) {
          playerDeathHandledRef.current[p.id] = true;
          spawnSmokeParticles(p.x, p.y);
        } else if (p.hp > 0 && playerDeathHandledRef.current[p.id]) {
          playerDeathHandledRef.current[p.id] = false;
        }
      });

      if (isMenuOpenRef.current) {
        render();
        animationFrameId = requestAnimationFrame(update);
        return;
      }

      const targetDash = targetDashRef.current;

      // Only move if not in countdown or menu
      if (!isLocked()) {
        if (targetDash && player.hp > 0) {
          const dx = targetDash.x - player.x;
          const dy = targetDash.y - player.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 2) {
            onPlayerUpdate({ x: targetDash.x, y: targetDash.y });
            setTargetDashPos(null);
          } else {
            const dashAngle = Math.atan2(dy, dx);
            const moveDist = DASH_SPEED * deltaTime;
            const ratio = moveDist / dist;
            let newX = player.x + dx * Math.min(ratio, 1);
            let newY = player.y + dy * Math.min(ratio, 1);
            
            // Map Glitch Fix: Bound position strictly with player radius buffer
            const d = Math.sqrt(newX * newX + newY * newY);
            if (d >= ARENA_RADIUS_PX - 22) {
              const a = Math.atan2(newY, newX);
              newX = Math.cos(a) * (ARENA_RADIUS_PX - 25);
              newY = Math.sin(a) * (ARENA_RADIUS_PX - 25);
              setTargetDashPos(null);
            }
            onPlayerUpdate({ x: newX, y: newY, angle: dashAngle });
          }
        }
      }

      if (player.isReloading && reloadStartTime > 0) {
        if (Date.now() - reloadStartTime >= RELOAD_TIME_MS) {
          onPlayerUpdate({ isReloading: false, ammo: PLAYER_MAX_AMMO });
        }
      }

      // Update Indicators
      indicatorsRef.current = indicatorsRef.current.map(ind => ({
        ...ind,
        y: ind.y - 50 * deltaTime,
        life: ind.life - deltaTime * 1.5
      })).filter(ind => ind.life > 0);

      // Update Particles (Smoke)
      particlesRef.current = particlesRef.current.map(p => ({
        ...p,
        x: p.x + p.vx * deltaTime,
        y: p.y + p.vy * deltaTime,
        life: p.life - deltaTime,
        size: p.size * (1 + deltaTime * 0.5) // Smoke expands
      })).filter(p => p.life > 0);

      // Update Projectiles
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

        if (p.ownerId === player.id) {
          let isHit = false;
          remotePlayersRef.current.forEach(rp => {
            if (isHit || rp.hp <= 0) return;
            if (isTeamMode && player.team === rp.team) return;

            const distToEnemy = Math.sqrt(Math.pow(nextX - rp.x, 2) + Math.pow(nextY - rp.y, 2));
            if (distToEnemy < PLAYER_COLLISION_RADIUS) {
              isHit = true;
              const distToShooter = Math.sqrt(Math.pow(player.x - rp.x, 2) + Math.pow(player.y - rp.y, 2));
              const damage = distToShooter <= DASH_RADIUS_PX ? 2 : 1;
              onEnemyHit(rp.id, damage, p.id, nextX, nextY);
            }
          });

          if (isHit) return { ...p, active: false };
        }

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

      // Arena Circle
      ctx.beginPath();
      ctx.arc(0, 0, ARENA_RADIUS_PX, 0, Math.PI * 2);
      ctx.fillStyle = '#C8E6C9';
      ctx.fill();
      ctx.strokeStyle = '#2E7D32';
      ctx.lineWidth = 10;
      ctx.stroke();

      // Floor Dots
      ctx.fillStyle = 'rgba(46, 125, 50, 0.1)';
      const dotSpacing = 80;
      for (let x = -ARENA_RADIUS_PX; x <= ARENA_RADIUS_PX; x += dotSpacing) {
        for (let y = -ARENA_RADIUS_PX; y <= ARENA_RADIUS_PX; y += dotSpacing) {
          if (Math.sqrt(x * x + y * y) < ARENA_RADIUS_PX - 20) {
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Aim Line
      if (isAimingRef.current && player.hp > 0 && !isLocked()) {
        ctx.beginPath();
        ctx.setLineDash([12, 12]);
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(
          player.x + Math.cos(aimAngleRef.current) * PROJECTILE_MAX_RANGE_PX,
          player.y + Math.sin(aimAngleRef.current) * PROJECTILE_MAX_RANGE_PX
        );
        ctx.strokeStyle = '#FFC107';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Dash Range
      if (player.hp > 0 && !isLocked()) {
        ctx.beginPath();
        ctx.setLineDash([10, 15]);
        ctx.arc(player.x, player.y, DASH_RADIUS_PX, 0, Math.PI * 2);
        ctx.strokeStyle = '#FF4081';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Particles (Smoke)
      particlesRef.current.forEach(p => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.fill();
        ctx.restore();
      });

      // Projectiles
      projectilesRef.current.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      });

      // Players
      remotes.forEach(p => {
        if (p.hp > 0) {
          drawPlayer(ctx, p.x, p.y, p.nickname, false, p.angle, p.hp, p.color, p.team);
        }
      });

      if (player.hp > 0) {
        drawPlayer(ctx, player.x, player.y, player.nickname, true, player.angle, player.hp, player.color, player.team);
      }

      // Damage Indicators
      indicatorsRef.current.forEach(ind => {
        ctx.save();
        ctx.font = `black ${28 + (1 - ind.life) * 15}px Space Grotesk`;
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255, 64, 129, ${ind.life})`;
        ctx.strokeStyle = `rgba(0, 0, 0, ${ind.life})`;
        ctx.lineWidth = 4;
        ctx.strokeText(ind.value.toString(), ind.x, ind.y);
        ctx.fillText(ind.value.toString(), ind.x, ind.y);
        ctx.restore();
      });

      ctx.restore();

      // Match Overlays
      if (roomStatusRef.current === 'round-over' || roomStatusRef.current === 'game-over') {
         ctx.save();
         ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
         ctx.fillRect(0, 0, canvas.width, canvas.height);
         
         const isMatch = roomStatusRef.current === 'game-over';
         let title = isMatch ? 'MATCH FINISHED' : 'ROUND OVER';
         let subtitle = '';
         let subColor = '#FFFFFF';

         if (lastWinner === 'draw') {
           subtitle = 'ITS A DRAW!';
         } else if (lastWinner) {
           const winnerP = allPlayers.find(p => p.id === lastWinner || p.team === lastWinner);
           subtitle = isTeamMode 
            ? `${lastWinner.toUpperCase()} TEAM WINS!`
            : `${winnerP?.nickname.toUpperCase() || 'PLAYER'} WINS!`;
           subColor = winnerP?.color || (lastWinner === 'red' ? '#FF5252' : '#64B5F6');
         }

         if (isMatch && matchWinner) {
            subtitle = matchWinner === 'draw' ? 'MATCH DRAWN!' : `${matchWinner.toUpperCase()} VICTORIOUS!`;
         }

         ctx.font = 'black 80px Space Grotesk';
         ctx.textAlign = 'center';
         ctx.fillStyle = '#FFFFFF';
         ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 40);

         ctx.font = 'black 120px Space Grotesk';
         ctx.fillStyle = subColor;
         ctx.strokeStyle = '#000000';
         ctx.lineWidth = 10;
         ctx.strokeText(subtitle, canvas.width / 2, canvas.height / 2 + 80);
         ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 80);
         ctx.restore();
      }

      // Match Countdown Overlay
      if (matchStartTimeRef.current && roomStatusRef.current === 'playing') {
        const remaining = matchStartTimeRef.current - Date.now();
        if (remaining > -1000) { // Keep "GO" for 1s
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          
          let text = '';
          let color = '#FFEB3B';
          if (remaining > 2000) text = '3';
          else if (remaining > 1000) text = '2';
          else if (remaining > 0) text = '1';
          else {
            text = 'GO!';
            color = '#4CAF50';
          }

          ctx.font = 'black 240px Space Grotesk';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = color;
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 18;
          ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
          ctx.fillText(text, canvas.width / 2, canvas.height / 2);
          ctx.restore();
        }
      }
    };

    const drawPlayer = (ctx: CanvasRenderingContext2D, x: number, y: number, name: string, isLocal: boolean, angle: number, hp: number, color?: string, team?: 'red' | 'blue') => {
      const radius = 22;
      const primaryColor = color || (isLocal ? '#FFEB3B' : '#FF0000');
      
      let outlineColor = '#000000';
      if (isTeamMode && team) {
        outlineColor = team === 'red' ? '#B71C1C' : '#1565C0';
      }

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = primaryColor;
      ctx.fill();
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 4;
      ctx.stroke();

      const eyeOffset = 6;
      const eyeRadius = 4;
      
      let lookAngle = angle;
      if (targetDashRef.current && playerRef.current.id === (isLocal ? playerRef.current.id : '')) {
         const dx = targetDashRef.current.x - x;
         const dy = targetDashRef.current.y - y;
         lookAngle = Math.atan2(dy, dx);
      }

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lookAngle);
      
      ctx.beginPath();
      ctx.arc(radius - 8, -eyeOffset, eyeRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(radius - 6, -eyeOffset, 2, 0, Math.PI * 2);
      ctx.fillStyle = '#000000';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(radius - 8, eyeOffset, eyeRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(radius - 6, eyeOffset, 2, 0, Math.PI * 2);
      ctx.fillStyle = '#000000';
      ctx.fill();
      
      ctx.restore();

      const hpBarW = 50;
      const hpBarH = 8;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.roundRect(x - hpBarW / 2 - 2, y - radius - 25 - 2, hpBarW + 4, hpBarH + 4, 4);
      ctx.fill();
      
      ctx.fillStyle = hp > 2 ? '#4CAF50' : '#F44336';
      const hpRatio = Math.max(0, hp / PLAYER_MAX_HP);
      ctx.beginPath();
      ctx.roundRect(x - hpBarW / 2, y - radius - 25, hpBarW * hpRatio, hpBarH, 2);
      ctx.fill();
      
      ctx.font = 'bold 12px Space Grotesk';
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.fillText(name, x, y - radius - 35);
    };

    animationFrameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animationFrameId);
  }, [reloadStartTime, onPlayerUpdate, onEnemyHit, onShoot, isTeamMode, spawnSmokeParticles, isLocked]);

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-full bg-[#E1F5FE] cursor-crosshair"
      onContextMenu={handleContextMenu}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseMove={handleMouseMove}
    >
      <canvas 
        ref={canvasRef}
        className="block w-full h-full"
      />

      {roomStatus === 'game-over' && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-32 flex flex-col items-center gap-4 pointer-events-auto">
          <Button 
            onClick={onResetToLobby}
            className="h-16 px-10 text-2xl font-black cartoon-border cartoon-shadow bg-primary text-black hover:scale-105 transition-transform uppercase italic"
          >
            Return to Lobby
          </Button>
        </div>
      )}
    </div>
  );
};
