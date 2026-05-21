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
  Projectile,
  ROUND_DURATION_MS,
  WINS_TO_VICTORY,
  DRAWS_TO_END,
  ARENA_RADIUS_PX
} from '@/lib/game-types';
import { cn } from '@/lib/utils';
import { useDatabase, useAuth, useDbList, useUser } from '@/firebase';
import { 
  ref, 
  onValue, 
  update, 
  remove, 
  runTransaction, 
  increment as rtdbIncrement,
  onDisconnect,
  set,
  push,
  get
} from 'firebase/database';
import { signInAnonymously } from 'firebase/auth';

export const ArcaneArena: React.FC = () => {
  const db = useDatabase();
  const auth = useAuth();
  const { user, loading: authLoading } = useUser();
  const [gameState, setGameState] = useState<'setup' | 'in-room'>('setup');
  const [initialLobbyStep, setInitialLobbyStep] = useState<'profile' | 'rooms'>('profile');
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [localPlayer, setLocalPlayer] = useState<PlayerState | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<PlayerState[]>([]);
  const [reloadStartTime, setReloadStartTime] = useState(0);
  const [lastShotTime, setLastShotTime] = useState(0);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [showEscMenu, setShowEscMenu] = useState(false);
  const [showHitFlash, setShowHitFlash] = useState(false);
  const [showDamageFlash, setShowDamageFlash] = useState(false);
  
  const lastHpRef = useRef<number>(PLAYER_MAX_HP);
  const lastSyncTimeRef = useRef<number>(0);

  const { data: rooms } = useDbList<RoomData>('rooms');
  const currentRoom = rooms?.find(r => r.id === currentRoomId);

  useEffect(() => {
    if (!authLoading && !user) {
      signInAnonymously(auth).catch(console.error);
    }
  }, [auth, user, authLoading]);

  const handleJoinGame = async (room: RoomData, nickname: string, color: string) => {
    if (!user) return;

    // Strict state rules: Block joining if match is active or room is full
    const isPlaying = room.status === 'playing' || room.status === 'round-over' || room.status === 'game-over';
    const isFull = (room.playerCount || 0) >= room.maxPlayers;
    if (isPlaying || isFull) {
      console.warn("Join blocked: Match in progress or room is full.");
      return;
    }

    const playerId = user.uid;
    const roomRef = ref(db, `rooms/${room.id}`);
    const playerRef = ref(db, `rooms/${room.id}/players/${playerId}`);

    try {
      const result = await runTransaction(roomRef, (currentRoom) => {
        if (!currentRoom) return undefined; 
        if (currentRoom.status !== 'waiting') return; 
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
          x: 0,
          y: 0,
          hp: PLAYER_MAX_HP,
          ammo: PLAYER_MAX_AMMO,
          isReloading: false,
          lastUpdated: Date.now(),
          joinedAt: Date.now(),
          angle: 0,
          color,
          status: 'lobby',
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
    setInitialLobbyStep('rooms'); // Strictly redirect back to Room List
    setCurrentRoomId(null);
    setLocalPlayer(null);
    setRemotePlayers([]);
    setShowEscMenu(false);
    setShowScoreboard(false);
  }, [currentRoomId, localPlayer, db]);

  // Authoritative Round referee logic for the Host
  useEffect(() => {
    if (!currentRoomId || !user || !currentRoom || currentRoom.hostId !== user.uid) return;
    if (currentRoom.status !== 'playing') return;

    const interval = setInterval(() => {
      const allPlayers = [localPlayer, ...remotePlayers].filter(p => !!p);
      const alivePlayers = allPlayers.filter(p => p.hp > 0);
      
      let winner: string | null = null;
      let isDraw = false;

      const timeRemaining = (currentRoom.roundStartTime || 0) + ROUND_DURATION_MS - Date.now();
      if (timeRemaining <= 0) {
        isDraw = true;
      } else {
        if (currentRoom.isTeamMode) {
          const redAlive = alivePlayers.some(p => p.team === 'red');
          const blueAlive = alivePlayers.some(p => p.team === 'blue');
          if (!redAlive && blueAlive) winner = 'blue';
          if (redAlive && !blueAlive) winner = 'red';
        } else if (alivePlayers.length <= 1) {
          if (alivePlayers.length === 1) winner = alivePlayers[0].id;
          else isDraw = true;
        }
      }

      if (winner || isDraw) {
        clearInterval(interval);
        
        const roomRef = ref(db, `rooms/${currentRoomId}`);
        runTransaction(roomRef, (room) => {
          if (!room) return room;
          
          if (!room.roundWins) room.roundWins = {};
          if (!room.draws) room.draws = 0;

          if (isDraw) {
            room.draws += 1;
            room.lastWinner = 'draw';
          } else if (winner) {
            const scoreKey = room.isTeamMode ? `team-${winner}` : winner;
            room.roundWins[scoreKey] = (room.roundWins[scoreKey] || 0) + 1;
            room.lastWinner = winner;
          }

          let matchWinner: string | null = null;
          if (room.draws >= DRAWS_TO_END) matchWinner = 'draw';
          else {
            Object.entries(room.roundWins).forEach(([key, wins]) => {
              if (wins as number >= WINS_TO_VICTORY) {
                matchWinner = key.replace('team-', '');
              }
            });
          }

          if (matchWinner) {
            room.status = 'game-over';
            room.matchWinner = matchWinner;
          } else {
            room.status = 'round-over';
          }
          
          return room;
        });

        // Round reset logic - authoritative position assignment
        setTimeout(() => {
          const resetRef = ref(db, `rooms/${currentRoomId}`);
          runTransaction(resetRef, (room) => {
            if (!room || room.status === 'game-over' || room.status === 'waiting') return room;
            
            const nextStartTime = Date.now() + 3000;
            room.status = 'playing';
            room.startTime = nextStartTime;
            room.roundStartTime = nextStartTime;
            
            if (room.players) {
              const playerIds = Object.keys(room.players).sort();
              const total = playerIds.length;
              const seedRotation = (nextStartTime % 1000) / 1000 * Math.PI * 2;
              const angleStep = (Math.PI * 2) / total;
              const spawnDist = ARENA_RADIUS_PX * 0.65;

              playerIds.forEach((id, index) => {
                const angle = seedRotation + (index * angleStep);
                room.players[id].hp = PLAYER_MAX_HP;
                room.players[id].ammo = PLAYER_MAX_AMMO;
                room.players[id].isReloading = false;
                room.players[id].x = Math.cos(angle) * spawnDist;
                room.players[id].y = Math.sin(angle) * spawnDist;
                room.players[id].angle = angle;
                room.players[id].lastUpdated = Date.now();
              });
            }
            return room;
          });
        }, 3000);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [currentRoom?.status, currentRoomId, user?.uid, localPlayer, remotePlayers, db, currentRoom?.roundStartTime, currentRoom?.hostId]);

  useEffect(() => {
    if (!currentRoomId || !user) return;

    const playersRef = ref(db, `rooms/${currentRoomId}/players`);
    const unsubscribe = onValue(playersRef, (snapshot) => {
      const val = snapshot.val();
      if (!val) {
        setRemotePlayers([]);
        return;
      }

      const playerList = Object.values(val) as PlayerState[];
      const playerIds = Object.keys(val);
      
      // Robust host migration
      if (currentRoom && !playerIds.includes(currentRoom.hostId)) {
        const sortedByJoin = [...playerList].sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
        const newHost = sortedByJoin[0];
        
        if (newHost) {
          const roomRef = ref(db, `rooms/${currentRoomId}`);
          const updates: any = { hostId: newHost.id };
          
          if (playerList.length === 1 && currentRoom.status !== 'waiting' && currentRoom.status !== 'game-over' && currentRoom.status !== 'round-over') {
            updates.status = 'waiting';
          }
          
          update(roomRef, updates);
        }
      }

      const others: PlayerState[] = [];
      
      Object.keys(val).forEach(id => {
        const data = val[id] as PlayerState;
        if (id === user.uid) {
          setLocalPlayer(prev => {
            if (!prev) return data;
            
            const essentialChanged = 
              prev.hp !== data.hp || 
              prev.team !== data.team || 
              prev.ammo !== data.ammo || 
              prev.status !== data.status ||
              prev.isReloading !== data.isReloading ||
              // Snap if server forces a position (like match start)
              Math.abs(prev.x - data.x) > 50 || Math.abs(prev.y - data.y) > 50;

            if (essentialChanged) {
              if (data.hp < prev.hp) {
                setShowDamageFlash(true);
                setTimeout(() => setShowDamageFlash(false), 200);
              }
              return { 
                ...prev, 
                x: data.x,
                y: data.y,
                hp: data.hp, 
                team: data.team, 
                ammo: data.ammo, 
                status: data.status,
                isReloading: data.isReloading 
              };
            }
            return prev;
          });
          lastHpRef.current = data.hp;
        } else {
          others.push(data);
        }
      });
      
      setRemotePlayers(others);
    });

    return () => unsubscribe();
  }, [currentRoomId, user?.uid, db, currentRoom]);

  const updateLocalPlayer = useCallback((updateData: Partial<PlayerState>) => {
    setLocalPlayer(prev => {
      if (!prev) return null;
      
      const newState = { ...prev, ...updateData, lastUpdated: Date.now() };
      
      if (updateData.isReloading === true && !prev.isReloading) {
        setReloadStartTime(Date.now());
      } else if (updateData.isReloading === false) {
        setReloadStartTime(0);
      }

      const now = Date.now();
      const isCritical = updateData.isReloading !== undefined || updateData.hp !== undefined || updateData.ammo !== undefined || updateData.status !== undefined;
      
      if (isCritical || (now - lastSyncTimeRef.current > 33)) {
        if (currentRoomId) {
          const playerRef = ref(db, `rooms/${currentRoomId}/players/${prev.id}`);
          update(playerRef, { 
            x: newState.x, 
            y: newState.y, 
            angle: newState.angle,
            hp: newState.hp,
            ammo: newState.ammo,
            isReloading: newState.isReloading,
            status: newState.status,
            lastUpdated: now
          });
          lastSyncTimeRef.current = now;
        }
      }

      return newState;
    });
  }, [currentRoomId, db]);

  const handleShoot = useCallback((projectile: Omit<Projectile, 'id' | 'distanceTraveled' | 'active'>) => {
    if (!currentRoomId) return;
    setLastShotTime(Date.now());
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

  const handleStartGame = useCallback(async () => {
    if (!currentRoomId) return;
    
    const roomRef = ref(db, `rooms/${currentRoomId}`);
    await runTransaction(roomRef, (room) => {
      if (!room) return room;
      
      const startTime = Date.now() + 3000;
      room.status = 'playing';
      room.startTime = startTime;
      room.roundStartTime = startTime;
      room.roundWins = {};
      room.draws = 0;
      room.matchWinner = null;
      room.lastWinner = null;

      if (room.players) {
        const playerIds = Object.keys(room.players).sort();
        const total = playerIds.length;
        const seedRotation = (startTime % 1000) / 1000 * Math.PI * 2;
        const angleStep = (Math.PI * 2) / total;
        const spawnDist = ARENA_RADIUS_PX * 0.65;

        playerIds.forEach((id, index) => {
          const angle = seedRotation + (index * angleStep);
          room.players[id].status = 'arena';
          room.players[id].hp = PLAYER_MAX_HP;
          room.players[id].ammo = PLAYER_MAX_AMMO;
          room.players[id].isReloading = false;
          room.players[id].x = Math.cos(angle) * spawnDist;
          room.players[id].y = Math.sin(angle) * spawnDist;
          room.players[id].angle = angle;
          room.players[id].lastUpdated = Date.now();
        });
      }
      return room;
    });
  }, [currentRoomId, db]);

  const handleReturnToLobby = useCallback(() => {
    if (!currentRoomId || !user) return;
    update(ref(db, `rooms/${currentRoomId}/players/${user.uid}`), { status: 'lobby' });
  }, [currentRoomId, user, db]);

  const handleResetToLobby = useCallback(() => {
    if (!currentRoomId) return;
    const roomRef = ref(db, `rooms/${currentRoomId}`);
    
    runTransaction(roomRef, (room) => {
      if (!room) return room;
      room.status = 'waiting';
      room.matchWinner = null;
      room.lastWinner = null;
      room.roundWins = {};
      room.draws = 0;
      
      if (room.players) {
        Object.keys(room.players).forEach(id => {
          room.players[id].hp = PLAYER_MAX_HP;
          room.players[id].ammo = PLAYER_MAX_AMMO;
          room.players[id].isReloading = false;
          room.players[id].status = 'lobby';
        });
      }
      return room;
    });
  }, [currentRoomId, db]);

  const handleSwitchTeam = useCallback((team: 'red' | 'blue') => {
    if (!currentRoomId || !user) return;
    const playerRef = ref(db, `rooms/${currentRoomId}/players/${user.uid}`);
    update(playerRef, { team });
  }, [currentRoomId, user, db]);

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

  if (gameState === 'setup' || !localPlayer) {
    return <Lobby onJoin={handleJoinGame} initialStep={initialLobbyStep} />;
  }

  if (localPlayer.status === 'lobby' || currentRoom?.status === 'waiting') {
    return (
      <PreGameLobby 
        room={currentRoom || { id: currentRoomId!, name: 'Arena', maxPlayers: 4, playerCount: 1, hostId: user?.uid!, status: 'waiting' }}
        localPlayer={localPlayer}
        remotePlayers={remotePlayers}
        onLeave={handleLeaveGame}
        onStart={handleStartGame}
        onSwitchTeam={handleSwitchTeam}
      />
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-y-auto bg-background">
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
        lastShotTime={lastShotTime}
        isMenuOpen={showEscMenu}
        onPlayerUpdate={updateLocalPlayer} 
        onShoot={handleShoot}
        onEnemyHit={handleEnemyHit}
        isTeamMode={currentRoom?.isTeamMode}
        matchStartTime={currentRoom?.startTime}
        roomStatus={currentRoom?.status}
        hostId={currentRoom?.hostId}
      />
      
      <HUD 
        player={localPlayer} 
        remotePlayers={remotePlayers}
        reloadStartTime={reloadStartTime}
        lastShotTime={lastShotTime}
        showScoreboard={showScoreboard}
        showEscMenu={showEscMenu}
        onLeave={handleLeaveGame}
        isTeamMode={currentRoom?.isTeamMode}
        roundStartTime={currentRoom?.roundStartTime}
        matchStartTime={currentRoom?.startTime}
        roomStatus={currentRoom?.status}
        roundWins={currentRoom?.roundWins}
        draws={currentRoom?.draws}
        lastWinner={currentRoom?.lastWinner}
        matchWinner={currentRoom?.matchWinner}
        onReturnToLobby={handleReturnToLobby}
        hostId={currentRoom?.hostId}
      />
    </div>
  );
};
