
"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Lobby } from './Lobby';
import { ArenaCanvas } from './ArenaCanvas';
import { HUD } from './HUD';
import { 
  PlayerState, 
  PLAYER_MAX_HP, 
  PLAYER_MAX_AMMO,
  RELOAD_TIME_MS,
  RoomData,
  Projectile
} from '@/lib/game-types';
import { cn } from '@/lib/utils';
import { useDatabase, useAuth, useUser } from '@/firebase';
import { 
  ref, 
  onValue, 
  update, 
  remove, 
  runTransaction, 
  increment as rtdbIncrement,
  onDisconnect,
  set,
  push
} from 'firebase/database';
import { signInAnonymously } from 'firebase/auth';

export const ArcaneArena: React.FC = () => {
  const db = useDatabase();
  const auth = useAuth();
  const { user, loading: authLoading } = useUser();
  const [gameState, setGameState] = useState<'setup' | 'playing'>('setup');
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [localPlayer, setLocalPlayer] = useState<PlayerState | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<PlayerState[]>([]);
  const [reloadStartTime, setReloadStartTime] = useState(0);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [showHitFlash, setShowHitFlash] = useState(false);
  const [showDamageFlash, setShowDamageFlash] = useState(false);
  
  const lastHpRef = useRef<number>(PLAYER_MAX_HP);
  const updateTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      signInAnonymously(auth).catch(console.error);
    }
  }, [auth, user, authLoading]);

  const handleJoinGame = async (room: RoomData, nickname: string, color: string) => {
    if (!user) return;

    const playerId = user.uid;
    const initialPlayer: PlayerState = {
      id: playerId,
      nickname,
      x: (Math.random() - 0.5) * 200,
      y: (Math.random() - 0.5) * 200,
      hp: PLAYER_MAX_HP,
      ammo: PLAYER_MAX_AMMO,
      isReloading: false,
      lastUpdated: Date.now(),
      angle: 0,
      color
    };

    const roomRef = ref(db, `rooms/${room.id}`);
    const playerRef = ref(db, `rooms/${room.id}/players/${playerId}`);

    try {
      await runTransaction(roomRef, (currentRoom) => {
        if (!currentRoom) return null;
        if ((currentRoom.playerCount || 0) >= currentRoom.maxPlayers) return; // Full
        
        currentRoom.playerCount = (currentRoom.playerCount || 0) + 1;
        if (!currentRoom.players) currentRoom.players = {};
        currentRoom.players[playerId] = initialPlayer;
        
        return currentRoom;
      });

      // Cleanup on disconnect
      onDisconnect(playerRef).remove();
      onDisconnect(ref(db, `rooms/${room.id}/playerCount`)).set(rtdbIncrement(-1));

      setCurrentRoomId(room.id);
      setLocalPlayer(initialPlayer);
      lastHpRef.current = initialPlayer.hp;
      setGameState('playing');
    } catch (e) {
      console.error("Failed to join room:", e);
    }
  };

  useEffect(() => {
    if (!currentRoomId || !localPlayer) return;

    const playersRef = ref(db, `rooms/${currentRoomId}/players`);
    const unsubscribe = onValue(playersRef, (snapshot) => {
      const others: PlayerState[] = [];
      const val = snapshot.val();
      
      if (val) {
        Object.keys(val).forEach(id => {
          const data = val[id] as PlayerState;
          if (id !== localPlayer.id) {
            others.push(data);
          } else {
            if (data.hp !== lastHpRef.current) {
              if (data.hp < lastHpRef.current) {
                setShowDamageFlash(true);
                setTimeout(() => setShowDamageFlash(false), 200);
              }
              lastHpRef.current = data.hp;
              setLocalPlayer(prev => prev ? { ...prev, hp: data.hp } : null);
            }
          }
        });
      }
      setRemotePlayers(others);
    });

    return () => {
      if (currentRoomId && localPlayer) {
        remove(ref(db, `rooms/${currentRoomId}/players/${localPlayer.id}`));
        update(ref(db, `rooms/${currentRoomId}`), { playerCount: rtdbIncrement(-1) });
      }
    };
  }, [currentRoomId, localPlayer?.id, db]);

  const updateLocalPlayer = useCallback((updateData: Partial<PlayerState>) => {
    setLocalPlayer(prev => {
      if (!prev) return null;
      const newState = { ...prev, ...updateData, lastUpdated: Date.now() };
      
      if (updateData.isReloading === true && !prev.isReloading) {
        setReloadStartTime(Date.now());
      } else if (updateData.isReloading === false) {
        setReloadStartTime(0);
      }

      if (!updateTimeoutRef.current) {
        updateTimeoutRef.current = setTimeout(() => {
          if (currentRoomId) {
            const playerRef = ref(db, `rooms/${currentRoomId}/players/${prev.id}`);
            update(playerRef, { 
              x: newState.x, 
              y: newState.y, 
              angle: newState.angle,
              hp: newState.hp,
              ammo: newState.ammo,
              isReloading: newState.isReloading,
              lastUpdated: Date.now()
            });
          }
          updateTimeoutRef.current = null;
        }, 33);
      }

      return newState;
    });
  }, [currentRoomId, db]);

  const handleShoot = useCallback((projectile: Omit<Projectile, 'id' | 'distanceTraveled' | 'active'>) => {
    if (!currentRoomId) return;
    const projectilesRef = ref(db, `rooms/${currentRoomId}/projectiles`);
    const newProjRef = push(projectilesRef);
    set(newProjRef, {
      ...projectile,
      id: newProjRef.key,
      distanceTraveled: 0,
      active: true
    });
  }, [currentRoomId, db]);

  const handleEnemyHit = useCallback((enemyId: string, damage: number, projectileId: string, hitX: number, hitY: number) => {
    if (!currentRoomId) return;
    
    // Atomically decrement health and remove projectile
    const enemyRef = ref(db, `rooms/${currentRoomId}/players/${enemyId}`);
    const projRef = ref(db, `rooms/${currentRoomId}/projectiles/${projectileId}`);
    const hitsRef = ref(db, `rooms/${currentRoomId}/hits`);
    
    update(enemyRef, {
      hp: rtdbIncrement(-damage)
    });
    
    remove(projRef);

    // Push hit event to DB for all clients to see indicators
    const newHitRef = push(hitsRef);
    set(newHitRef, {
      id: newHitRef.key,
      x: hitX,
      y: hitY,
      value: damage,
      timestamp: Date.now()
    });

    setShowHitFlash(true);
    setTimeout(() => setShowHitFlash(false), 150);
  }, [currentRoomId, db]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') { e.preventDefault(); setShowScoreboard(true); }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Tab') setShowScoreboard(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  if (gameState === 'setup' || !localPlayer) {
    return <Lobby onJoin={handleJoinGame} />;
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-background">
      <div className={cn(
        "fixed inset-0 pointer-events-none z-50 transition-opacity duration-150 shadow-[inset_0_0_100px_rgba(239,68,68,0.5)]",
        showHitFlash ? "opacity-100" : "opacity-0"
      )} />

      <div className={cn(
        "fixed inset-0 pointer-events-none z-[60] transition-opacity duration-200 bg-destructive/20",
        showDamageFlash ? "opacity-100" : "opacity-0"
      )} />

      {localPlayer.hp <= 0 && (
        <div className="fixed inset-0 bg-black/40 z-[70] pointer-events-none animate-in fade-in duration-1000" />
      )}
      
      <ArenaCanvas 
        roomId={currentRoomId!}
        localPlayer={localPlayer} 
        remotePlayers={remotePlayers} 
        reloadStartTime={reloadStartTime}
        onPlayerUpdate={updateLocalPlayer} 
        onShoot={handleShoot}
        onEnemyHit={handleEnemyHit}
      />
      
      <HUD 
        player={localPlayer} 
        remotePlayers={remotePlayers}
        reloadStartTime={reloadStartTime}
        showScoreboard={showScoreboard}
      />
    </div>
  );
};
