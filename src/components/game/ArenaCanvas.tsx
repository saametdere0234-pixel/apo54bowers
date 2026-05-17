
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
import { ref, onChildAdded, onChildRemoved, remove } from 'firebase/database';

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

interface InterpolatedPlayer {
  id: string;
  x: number;
  y: number;
  angle: number;
}

interface ArenaCanvasProps {
  roomId: string;
  localPlayer: PlayerState;
  remotePlayers: PlayerState[];
  reloadStartTime: number;
  lastShotTime: number;
  isMenuOpen: boolean;
  onPlayerUpdate: (update: Partial<PlayerState>) => void;
  onShoot: (projectile: Omit<Projectile, 'id' | 'distanceTraveled' | 'active'>) => void;
  onEnemyHit: (id: string, damage: number, projectileId: string, x: number, y: number) => void;
  isTeamMode?: boolean;
  matchStartTime?: number;
  roomStatus?: string;
  hostId?: string;
}

const lerp = (start: number, end: number, t: number) => start + (end - start) * t;

const lerpAngle = (start: number, end: number, t: number) => {
  const diff = ((end - start + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return start + diff * t;
};

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({ 
  roomId,
  localPlayer, 
  remotePlayers, 
  reloadStartTime,
  lastShotTime,
  isMenuOpen,
  onPlayerUpdate,
  onShoot,
  onEnemyHit,
  isTeamMode,
  matchStartTime,
  roomStatus,
  hostId
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const db = useDatabase();
  
  const projectilesRef = useRef<Projectile[]>([]);
  const indicatorsRef = useRef<DamageIndicator[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const playerDeathHandledRef = useRef<Record<string, boolean>>({});
  
  const renderLocalPlayerRef = useRef<InterpolatedPlayer>({
    id: localPlayer.id,
    x: localPlayer.x,
    y: localPlayer.y,
    angle: localPlayer.angle
  });
  
  const remoteTargetsRef = useRef<Record<string, PlayerState>>({});
  const interpolatedRemotesRef = useRef<Record<string, InterpolatedPlayer>>({});

  const [targetDashPos, setTargetDashPos] = useState<{x: number, y: number} | null>(null);
  const [isAiming, setIsAiming] = useState(false);
  const [aimAngle, setAimAngle] = useState(0);

  const playerStateRef = useRef(localPlayer);
  const remotePlayersStateRef = useRef(remotePlayers);
  const targetDashRef = useRef(targetDashPos);
  const isAimingRef = useRef(false);
  const aimAngleRef = useRef(0);
  const isMenuOpenRef = useRef(isMenuOpen);
  const matchStartTimeRef = useRef(matchStartTime);
  const roomStatusRef = useRef(roomStatus);
  const hostIdRef = useRef(hostId);

  useEffect(() => {
    playerStateRef.current = localPlayer;
    const dx = localPlayer.x - renderLocalPlayerRef.current.x;
    const dy = localPlayer.y - renderLocalPlayerRef.current.y;
    // Immediate snap if lag is huge (e.g., spawn or respawn)
    if (Math.sqrt(dx * dx + dy * dy) > 80) {
      renderLocalPlayerRef.current.x = localPlayer.x;
      renderLocalPlayerRef.current.y = localPlayer.y;
    }
  }, [localPlayer]);

  useEffect(() => {
    remotePlayersStateRef.current = remotePlayers;
    remotePlayers.forEach(p => {
      remoteTargetsRef.current[p.id] = p;
      if (!interpolatedRemotesRef.current[p.id]) {
        interpolatedRemotesRef.current[p.id] = { id: p.id, x: p.x, y: p.y, angle: p.angle };
      }
    });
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
    hostIdRef.current = hostId;
  }, [hostId]);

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
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 40 + 10;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.8 + Math.random() * 0.4,
        size: Math.random() * 12 + 6,
        color: `rgba(180, 180, 180, ${0.4 + Math.random() * 0.2})`
      });
    }
  }, []);

  const screenToWorld = useCallback((screenX: number, screenY: number) => {
    if (!containerRef.current || !canvasRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    return {
      x: (screenX - rect.left) - centerX + renderLocalPlayerRef.current.x,
      y: (screenY - rect.top) - centerY + renderLocalPlayerRef.current.y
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
    if (isLocked() || playerStateRef.current.hp <= 0) return;
    const worldPos = screenToWorld(e.clientX, e.clientY);
    const dx = worldPos.x - renderLocalPlayerRef.current.x;
    const dy = worldPos.y - renderLocalPlayerRef.current.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist <= DASH_RADIUS_PX) {
      setTargetDashPos(worldPos);
    } else {
      const angle = Math.atan2(dy, dx);
      setTargetDashPos({
        x: renderLocalPlayerRef.current.x + Math.cos(angle) * DASH_RADIUS_PX,
        y: renderLocalPlayerRef.current.y + Math.sin(angle) * DASH_RADIUS_PX
      });
    }
  }, [screenToWorld, isLocked]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (isLocked() || e.button !== 0 || playerStateRef.current.hp <= 0) return;
    const player = playerStateRef.current;
    if (player.ammo <= 0 || player.isReloading) return;
    
    if (Date.now() - lastShotTime < SHOT_COOLDOWN_MS) return;

    setIsAiming(true);
    const worldPos = screenToWorld(e.clientX, e.clientY);
    const angle = Math.atan2(worldPos.y - renderLocalPlayerRef.current.y, worldPos.x - renderLocalPlayerRef.current.x);
    setAimAngle(angle);
    onPlayerUpdate({ angle });
  }, [lastShotTime, screenToWorld, onPlayerUpdate, isLocked]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (isLocked() || e.button !== 0 || !isAimingRef.current) {
      setIsAiming(false);
      return;
    }

    const player = playerStateRef.current;
    const angle = aimAngleRef.current;

    onShoot({
      ownerId: player.id,
      x: renderLocalPlayerRef.current.x,
      y: renderLocalPlayerRef.current.y,
      vx: Math.cos(angle) * PROJECTILE_SPEED,
      vy: Math.sin(angle) * PROJECTILE_SPEED,
      startTime: Date.now(),
      color: player.color || '#FFEB3B'
    });

    const newAmmo = player.ammo - 1;
    const updates: Partial<PlayerState> = { ammo: newAmmo, angle };
    
    if (newAmmo === 0) {
      updates.isReloading = true;
    }

    onPlayerUpdate(updates);
    setIsAiming(false);
  }, [onShoot, onPlayerUpdate, isLocked]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isLocked() || playerStateRef.current.hp <= 0) return;
    const worldPos = screenToWorld(e.clientX, e.clientY);
    const angle = Math.atan2(worldPos.y - renderLocalPlayerRef.current.y, worldPos.x - renderLocalPlayerRef.current.x);
    
    if (isAimingRef.current) {
      setAimAngle(angle);
      onPlayerUpdate({ angle });
    }
  }, [screenToWorld, onPlayerUpdate, isLocked]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isLocked()) return;
      const player = playerStateRef.current;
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

    const updateLoop = (timestamp: number) => {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const deltaTime = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
      lastTimestamp = timestamp;

      const player = playerStateRef.current;
      const allPlayersState = [playerStateRef.current, ...remotePlayersStateRef.current];

      // Handle visual effects for deaths
      allPlayersState.forEach(p => {
        if (p.hp <= 0 && !playerDeathHandledRef.current[p.id]) {
          playerDeathHandledRef.current[p.id] = true;
          spawnSmokeParticles(p.x, p.y);
        } else if (p.hp > 0 && playerDeathHandledRef.current[p.id]) {
          playerDeathHandledRef.current[p.id] = false;
        }
      });

      // SYNC LOCK: During countdown, snap all visuals to DB coordinates to fix desync
      const isCountingDown = roomStatusRef.current === 'playing' && matchStartTimeRef.current && Date.now() < matchStartTimeRef.current;
      
      if (isCountingDown) {
        // Snap local visual to DB state
        renderLocalPlayerRef.current.x = player.x;
        renderLocalPlayerRef.current.y = player.y;
        renderLocalPlayerRef.current.angle = player.angle;

        // Snap all remotes to DB state
        remotePlayersStateRef.current.forEach(p => {
          const interp = interpolatedRemotesRef.current[p.id];
          if (interp) {
            interp.x = p.x;
            interp.y = p.y;
            interp.angle = p.angle;
          }
        });
        
        setTargetDashPos(null);
      } else if (!isLocked()) {
        const targetDash = targetDashRef.current;
        if (targetDash && player.hp > 0) {
          const dx = targetDash.x - renderLocalPlayerRef.current.x;
          const dy = targetDash.y - renderLocalPlayerRef.current.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 3) {
            renderLocalPlayerRef.current.x = targetDash.x;
            renderLocalPlayerRef.current.y = targetDash.y;
            onPlayerUpdate({ x: targetDash.x, y: targetDash.y });
            setTargetDashPos(null);
          } else {
            const dashAngle = Math.atan2(dy, dx);
            const moveDist = DASH_SPEED * deltaTime;
            const ratio = moveDist / dist;
            let newX = renderLocalPlayerRef.current.x + dx * Math.min(ratio, 1);
            let newY = renderLocalPlayerRef.current.y + dy * Math.min(ratio, 1);
            
            const d = Math.sqrt(newX * newX + newY * newY);
            if (d >= ARENA_RADIUS_PX - 27) {
              const a = Math.atan2(newY, newX);
              newX = Math.cos(a) * (ARENA_RADIUS_PX - 32);
              newY = Math.sin(a) * (ARENA_RADIUS_PX - 32);
              setTargetDashPos(null);
            }
            
            renderLocalPlayerRef.current.x = newX;
            renderLocalPlayerRef.current.y = newY;
            renderLocalPlayerRef.current.angle = dashAngle;
            
            onPlayerUpdate({ x: newX, y: newY, angle: dashAngle });
          }
        } else if (player.hp > 0 && isAimingRef.current) {
          renderLocalPlayerRef.current.angle = aimAngleRef.current;
        }
      }

      // Smooth out remote player movement with interpolation (unless snapping)
      if (!isCountingDown) {
        remotePlayersStateRef.current.forEach(p => {
          const target = remoteTargetsRef.current[p.id];
          const current = interpolatedRemotesRef.current[p.id];
          if (target && current) {
            const t = 1 - Math.pow(0.01, deltaTime); 
            current.x = lerp(current.x, target.x, t);
            current.y = lerp(current.y, target.y, t);
            current.angle = lerpAngle(current.angle, target.angle, t);
          }
        });
      }

      if (player.isReloading && reloadStartTime > 0) {
        if (Date.now() - reloadStartTime >= RELOAD_TIME_MS) {
          onPlayerUpdate({ isReloading: false, ammo: PLAYER_MAX_AMMO });
        }
      }

      indicatorsRef.current = indicatorsRef.current.map(ind => ({
        ...ind,
        y: ind.y - 50 * deltaTime,
        life: ind.life - deltaTime * 1.5
      })).filter(ind => ind.life > 0);

      particlesRef.current = particlesRef.current.map(p => ({
        ...p,
        x: p.x + p.vx * deltaTime,
        y: p.y + p.vy * deltaTime,
        life: p.life - deltaTime,
        size: p.size * (1 + deltaTime * 0.2)
      })).filter(p => p.life > 0);

      projectilesRef.current = projectilesRef.current.map(p => {
        if (!p.active) return p;
        const dx = p.vx * deltaTime;
        const dy = p.vy * deltaTime;
        const stepDist = Math.sqrt(dx * dx + dy * dy);
        const newDist = (p.distanceTraveled || 0) + stepDist;
        
        let nowActive = true;
        if (newDist > PROJECTILE_MAX_RANGE_PX) nowActive = false;

        const nextX = p.x + dx;
        const nextY = p.y + dy;

        if (Math.sqrt(nextX * nextX + nextY * nextY) > ARENA_RADIUS_PX - 5) {
          nowActive = false;
        }

        if (p.ownerId === player.id) {
          let isHit = false;
          remotePlayersStateRef.current.forEach(rp => {
            if (isHit || rp.hp <= 0) return;
            if (isTeamMode && player.team === rp.team) return;

            const enemyPos = interpolatedRemotesRef.current[rp.id] || rp;
            const distToEnemy = Math.sqrt(Math.pow(nextX - enemyPos.x, 2) + Math.pow(nextY - enemyPos.y, 2));
            if (distToEnemy < PLAYER_COLLISION_RADIUS) {
              isHit = true;
              const distToShooter = Math.sqrt(Math.pow(renderLocalPlayerRef.current.x - enemyPos.x, 2) + Math.pow(renderLocalPlayerRef.current.y - enemyPos.y, 2));
              const damage = distToShooter <= DASH_RADIUS_PX ? 2 : 1;
              onEnemyHit(rp.id, damage, p.id, nextX, nextY);
            }
          });

          if (isHit) nowActive = false;
          
          if (!nowActive && !isHit) {
            remove(ref(db, `rooms/${roomId}/projectiles/${p.id}`));
          }
        }

        return { ...p, x: nextX, y: nextY, distanceTraveled: newDist, active: nowActive };
      }).filter(p => p.active);

      render();
      animationFrameId = requestAnimationFrame(updateLoop);
    };

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const localP = renderLocalPlayerRef.current;
      const localState = playerStateRef.current;
      const remotes = remotePlayersStateRef.current;
      const currentHostId = hostIdRef.current;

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
      ctx.translate(centerX - localP.x, centerY - localP.y);

      // Draw Arena
      ctx.beginPath();
      ctx.arc(0, 0, ARENA_RADIUS_PX, 0, Math.PI * 2);
      ctx.fillStyle = '#C8E6C9';
      ctx.fill();
      ctx.strokeStyle = '#2E7D32';
      ctx.lineWidth = 10;
      ctx.stroke();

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

      // Draw Aim Line
      if (isAimingRef.current && localState.hp > 0 && !isLocked()) {
        ctx.beginPath();
        ctx.setLineDash([12, 12]);
        ctx.moveTo(localP.x, localP.y);
        ctx.lineTo(
          localP.x + Math.cos(aimAngleRef.current) * PROJECTILE_MAX_RANGE_PX,
          localP.y + Math.sin(aimAngleRef.current) * PROJECTILE_MAX_RANGE_PX
        );
        ctx.strokeStyle = '#FFC107';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw Dash Range
      if (localState.hp > 0 && !isLocked()) {
        ctx.beginPath();
        ctx.setLineDash([10, 15]);
        ctx.arc(localP.x, localP.y, DASH_RADIUS_PX, 0, Math.PI * 2);
        ctx.strokeStyle = '#FF4081';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      particlesRef.current.forEach(p => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fill();
        ctx.restore();
      });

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

      remotes.forEach(p => {
        const interp = interpolatedRemotesRef.current[p.id];
        if (p.hp > 0 && interp) {
          drawPlayer(ctx, interp.x, interp.y, p.nickname, false, interp.angle, p.hp, p.color, p.team, p.id === currentHostId);
        }
      });

      if (localState.hp > 0) {
        drawPlayer(ctx, localP.x, localP.y, localState.nickname, true, localP.angle, localState.hp, localState.color, localState.team, localState.id === currentHostId);
      }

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
    };

    const drawPlayer = (ctx: CanvasRenderingContext2D, x: number, y: number, name: string, isLocal: boolean, angle: number, hp: number, color?: string, team?: 'red' | 'blue', isHost?: boolean) => {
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
      if (targetDashRef.current && isLocal) {
         const dx = targetDashRef.current.x - x;
         const dy = targetDashRef.current.y - y;
         lookAngle = Math.atan2(dy, dx);
      }

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lookAngle);
      
      // Eyes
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

      // HP Bar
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
      
      const displayName = isHost ? `👑 ${name}` : name;
      ctx.fillText(displayName, x, y - radius - 35);
    };

    animationFrameId = requestAnimationFrame(updateLoop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [reloadStartTime, onPlayerUpdate, onEnemyHit, onShoot, isTeamMode, spawnSmokeParticles, isLocked, roomId, db]);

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
    </div>
  );
};
