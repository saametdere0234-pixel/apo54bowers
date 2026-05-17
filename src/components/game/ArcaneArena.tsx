
"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Lobby } from './Lobby';
import { ArenaCanvas } from './ArenaCanvas';
import { HUD } from './HUD';
import { PreGameLobby } from './PreGameLobby';
import { 
  PlayerState, 
  PLAYER_MAX_HP, 
  PLAYER_MAX_AMMO,
  RoomData,
  Projectile
} from '@/lib/game-types';
import { cn } from '@/lib/utils';
import { useDatabase, useAuth, useUser, useDbList } from '@/firebase';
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
  const [gameState, setGameState] = useState<'setup' | 'in-room'>('setup');
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [localPlayer, setLocalPlayer] = useState<PlayerState | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<PlayerState[]>([]);
  const [reloadStartTime, setReloadStartTime] = useState(0);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [showEscMenu, setShowEscMenu] = useState(false);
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
    const roomRef = ref(db, `rooms/${room.id}`);
    const playerRef = ref(db, `rooms/${room.id}/players/${playerId}`);

    try {
      const result = await runTransaction(roomRef, (currentRoom) => {
        if (!currentRoom) return undefined; 
        if (currentRoom.status === 'playing') return; // Cannot join in-progress
        if ((currentRoom.playerCount || 0) >= currentRoom.maxPlayers) return; 
        
        let assignedTeam: 'red' | 'blue' | undefined = undefined;
        
        if (currentRoom.isTeamMode) {
          const players = currentRoom.players || {};
          const redCount = Object.values(players).filter((p: any) => p.team === 'red').length;
          const blueCount = Object.values(players).filter((p: any) => p.team === 'blue').length;
          assignedTeam = blueCount <= redCount ? 'blue' : 'red';
        }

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
          color,
          ...(assignedTeam ? { team: assignedTeam } : {})
        };

        currentRoom.playerCount = (currentRoom.playerCount || 0) + 1;
        if (!currentRoom.players) currentRoom.players = {};
        currentRoom.players[playerId] = initialPlayer;
        
        return currentRoom;
      });

      if (!result.committed) {
        console.error("Room was full, in-progress, or missing");
        return;
      }

      const joinedRoom = result.snapshot.val();
      if (!joinedRoom || !joinedRoom.players || !joinedRoom.players[playerId]) {
        console.error("Room data missing after join");
        return;
      }
      
      const localData = joinedRoom.players[playerId];

      onDisconnect(playerRef).remove();
      onDisconnect(roomRef).update({ playerCount: rtdbIncrement(-1) });

      setCurrentRoomId(room.id);
      setLocalPlayer(localData);
      lastHpRef.current = localData.hp;
      setGameState('in-room');
    } catch (e) {
      console.error("Failed to join room:", e);
    }
  };

  const handleLeaveGame = useCallback(() => {
    if (currentRoomId && localPlayer) {
      const playerRef = ref(db, `rooms/${currentRoomId}/players/${localPlayer.id}`);
      const roomRef = ref(db, `rooms/${currentRoomId}`);
      
      remove(playerRef);
      runTransaction(roomRef, (room) => {
        if (room) {
          room.playerCount = (room.playerCount || 0) - 1;
          if (room.playerCount <= 0) return null;
        }
        return room;
      });
    }
    
    setGameState('setup');
    setCurrentRoomId(null);
    setLocalPlayer(null);
    setRemotePlayers([]);
    setShowEscMenu(false);
    setShowScoreboard(false);
  }, [currentRoomId, localPlayer, db]);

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
              setLocalPlayer(prev => prev ? { ...prev, hp: data.hp, team: data.team } : null);
            } else if (data.team !== localPlayer.team) {
              setLocalPlayer(prev => prev ? { ...prev, team: data.team } : null);
            }
          }
        });
      }
      setRemotePlayers(others);
    });

    return () => unsubscribe();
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
    
    const enemyRef = ref(db, `rooms/${currentRoomId}/players/${enemyId}`);
    const projRef = ref(db, `rooms/${currentRoomId}/projectiles/${projectileId}`);
    const hitsRef = ref(db, `rooms/${currentRoomId}/hits`);
    
    update(enemyRef, {
      hp: rtdbIncrement(-damage)
    });
    
    remove(projRef);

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

  const handleStartGame = useCallback(() => {
    if (!currentRoomId) return;
    update(ref(db, `rooms/${currentRoomId}`), { status: 'playing' });
  }, [currentRoomId, db]);

  const handleSwitchTeam = useCallback((team: 'red' | 'blue') => {
    if (!currentRoomId || !localPlayer) return;
    update(ref(db, `rooms/${currentRoomId}/players/${localPlayer.id}`), { team });
  }, [currentRoomId, localPlayer, db]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') { 
        e.preventDefault(); 
        setShowScoreboard(true); 
      }
      if (e.key === 'Escape') {
        setShowEscMenu(prev => !prev);
      }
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

  const { data: rooms } = useDbList<RoomData>('rooms');
  const currentRoom = rooms?.find(r => r.id === currentRoomId);

  if (gameState === 'setup' || !localPlayer) {
    return <Lobby onJoin={handleJoinGame} />;
  }

  // Pre-Game Lobby State
  if (currentRoom?.status === 'waiting') {
    return (
      <PreGameLobby 
        room={currentRoom}
        localPlayer={localPlayer}
        remotePlayers={remotePlayers}
        onLeave={handleLeaveGame}
        onStart={handleStartGame}
        onSwitchTeam={handleSwitchTeam}
      />
    );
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
        isTeamMode={currentRoom?.isTeamMode}
      />
      
      <HUD 
        player={localPlayer} 
        remotePlayers={remotePlayers}
        reloadStartTime={reloadStartTime}
        showScoreboard={showScoreboard}
        showEscMenu={showEscMenu}
        onLeave={handleLeaveGame}
        isTeamMode={currentRoom?.isTeamMode}
      />
    </div>
  );
};
