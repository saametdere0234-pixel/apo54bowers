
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
  RoomData
} from '@/lib/game-types';
import { cn } from '@/lib/utils';
import { useFirestore, useAuth, useUser } from '@/firebase';
import { 
  collection, 
  doc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot,
  increment,
  runTransaction
} from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

export const ArcaneArena: React.FC = () => {
  const db = useFirestore();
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

  // Authenticate anonymously if not already signed in
  useEffect(() => {
    if (!authLoading && !user) {
      signInAnonymously(auth).catch((err) => {
        if (err.code === 'auth/operation-not-allowed') {
          console.error("Anonymous auth not enabled in Firebase Console.");
        } else {
          console.error("Auth failed:", err);
        }
      });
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

    const playerRef = doc(db, 'rooms', room.id, 'players', playerId);
    const roomRef = doc(db, 'rooms', room.id);

    try {
      await runTransaction(db, async (transaction) => {
        const roomSnap = await transaction.get(roomRef);
        if (!roomSnap.exists()) throw new Error("Arena no longer exists!");
        
        const currentCount = roomSnap.data().playerCount || 0;
        if (currentCount >= roomSnap.data().maxPlayers) throw new Error("Arena is full!");

        transaction.set(playerRef, initialPlayer);
        transaction.update(roomRef, { playerCount: increment(1) });
      });

      setCurrentRoomId(room.id);
      setLocalPlayer(initialPlayer);
      lastHpRef.current = initialPlayer.hp;
      setGameState('playing');
    } catch (e: any) {
      errorEmitter.emit('permission-error', new FirestorePermissionError({
        path: playerRef.path,
        operation: 'write',
        requestResourceData: initialPlayer
      }));
    }
  };

  // Sync Remote Players and Local Damage
  useEffect(() => {
    if (!currentRoomId || !localPlayer) return;

    const playersRef = collection(db, 'rooms', currentRoomId, 'players');
    const unsubscribe = onSnapshot(playersRef, (snapshot) => {
      const others: PlayerState[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data() as PlayerState;
        if (data.id !== localPlayer.id) {
          others.push(data);
        } else {
          // Sync HP changes (taking damage from others)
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
      setRemotePlayers(others);
    }, (err) => {
      errorEmitter.emit('permission-error', new FirestorePermissionError({
        path: playersRef.path,
        operation: 'list',
      }));
    });

    const cleanup = () => {
      if (!currentRoomId || !localPlayer) return;
      const playerRef = doc(db, 'rooms', currentRoomId, 'players', localPlayer.id);
      const roomRef = doc(db, 'rooms', currentRoomId);
      
      deleteDoc(playerRef).catch(() => {});
      updateDoc(roomRef, { playerCount: increment(-1) }).catch(() => {});
    };

    window.addEventListener('beforeunload', cleanup);
    return () => {
      unsubscribe();
      window.removeEventListener('beforeunload', cleanup);
      cleanup();
    };
  }, [currentRoomId, localPlayer?.id, db]);

  const updateLocalPlayer = useCallback((update: Partial<PlayerState>) => {
    setLocalPlayer(prev => {
      if (!prev) return null;
      const newState = { ...prev, ...update, lastUpdated: Date.now() };
      
      if (update.isReloading === true) {
        setReloadStartTime(Date.now());
      } else if (update.isReloading === false) {
        setReloadStartTime(0);
      }

      // Throttle Firestore updates
      if (!updateTimeoutRef.current) {
        updateTimeoutRef.current = setTimeout(() => {
          if (currentRoomId) {
            const playerRef = doc(db, 'rooms', currentRoomId, 'players', prev.id);
            updateDoc(playerRef, { 
              x: newState.x, 
              y: newState.y, 
              angle: newState.angle,
              hp: newState.hp,
              ammo: newState.ammo,
              isReloading: newState.isReloading,
              lastUpdated: Date.now()
            }).catch(() => {
              errorEmitter.emit('permission-error', new FirestorePermissionError({
                path: playerRef.path,
                operation: 'update',
                requestResourceData: update
              }));
            });
          }
          updateTimeoutRef.current = null;
        }, 50);
      }

      return newState;
    });
  }, [currentRoomId, db]);

  const handleEnemyHit = useCallback((enemyId: string, damage: number) => {
    if (!currentRoomId) return;
    
    const enemyRef = doc(db, 'rooms', currentRoomId, 'players', enemyId);
    updateDoc(enemyRef, { hp: increment(-damage) })
      .catch(() => {
        errorEmitter.emit('permission-error', new FirestorePermissionError({
          path: enemyRef.path,
          operation: 'update',
        }));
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

  const reloadProgress = localPlayer.isReloading 
    ? Math.min(1, (Date.now() - reloadStartTime) / RELOAD_TIME_MS) 
    : 0;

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
      
      <ArenaCanvas 
        localPlayer={localPlayer} 
        remotePlayers={remotePlayers} 
        onPlayerUpdate={updateLocalPlayer} 
        onEnemyHit={handleEnemyHit}
      />
      
      <HUD 
        player={localPlayer} 
        remotePlayers={remotePlayers}
        reloadProgress={reloadProgress}
        showScoreboard={showScoreboard}
      />
    </div>
  );
};
