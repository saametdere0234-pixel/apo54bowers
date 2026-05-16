
"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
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
import { useFirestore, useCollection, useAuth } from '@/firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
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

  // Authenticate anonymously
  useEffect(() => {
    signInAnonymously(auth).catch(console.error);
  }, [auth]);

  const handleJoinGame = async (room: RoomData, nickname: string, color: string) => {
    const playerId = auth.currentUser?.uid || Math.random().toString(36).substr(2, 9);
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

    setCurrentRoomId(room.id);
    setLocalPlayer(initialPlayer);
    lastHpRef.current = initialPlayer.hp;

    // Register player in the room subcollection and increment count transactionally
    const playerRef = doc(db, 'rooms', room.id, 'players', playerId);
    const roomRef = doc(db, 'rooms', room.id);

    try {
      await runTransaction(db, async (transaction) => {
        const roomSnap = await transaction.get(roomRef);
        if (!roomSnap.exists()) throw new Error("Room does not exist!");
        
        transaction.set(playerRef, initialPlayer);
        // Only increment if room wasn't just created (Lobby handles starting with 1)
        if (room.playerCount > 0) {
          transaction.update(roomRef, { playerCount: increment(1) });
        }
      });
      setGameState('playing');
    } catch (e) {
      console.error("Join transaction failed", e);
    }
  };

  // Sync Remote Players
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
          // Sync remote HP changes back to local state
          if (data.hp !== localPlayer.hp) {
            setLocalPlayer(prev => {
               if (!prev) return null;
               if (data.hp < prev.hp) {
                 setShowDamageFlash(true);
                 setTimeout(() => setShowDamageFlash(false), 200);
               }
               return { ...prev, hp: data.hp };
            });
          }
        }
      });
      setRemotePlayers(others);
    }, (err) => {
      const permissionError = new FirestorePermissionError({
        path: playersRef.path,
        operation: 'list',
      });
      errorEmitter.emit('permission-error', permissionError);
    });

    const cleanup = async () => {
      const playerRef = doc(db, 'rooms', currentRoomId, 'players', localPlayer.id);
      const roomRef = doc(db, 'rooms', currentRoomId);
      
      // Attempt cleanup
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

      // Detect damage for full screen flash
      if (newState.hp < lastHpRef.current) {
        setShowDamageFlash(true);
        setTimeout(() => setShowDamageFlash(false), 200);
      }
      lastHpRef.current = newState.hp;

      // Throttle Firestore updates for performance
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
            }).catch(async () => {
              const permissionError = new FirestorePermissionError({
                path: playerRef.path,
                operation: 'update',
                requestResourceData: update
              });
              errorEmitter.emit('permission-error', permissionError);
            });
          }
          updateTimeoutRef.current = null;
        }, 50); // 20fps sync
      }

      return newState;
    });
  }, [currentRoomId, db]);

  const handleEnemyHit = useCallback((enemyId: string, damage: number) => {
    if (!currentRoomId) return;
    
    const enemyRef = doc(db, 'rooms', currentRoomId, 'players', enemyId);
    updateDoc(enemyRef, { hp: increment(-damage) })
      .catch(async () => {
        const permissionError = new FirestorePermissionError({
          path: enemyRef.path,
          operation: 'update',
        });
        errorEmitter.emit('permission-error', permissionError);
      });

    setShowHitFlash(true);
    setTimeout(() => setShowHitFlash(false), 150);
  }, [currentRoomId, db]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        setShowScoreboard(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        setShowScoreboard(false);
      }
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
      {/* Hit Flash Vignette (when damaging others) */}
      <div className={cn(
        "fixed inset-0 pointer-events-none z-50 transition-opacity duration-150 shadow-[inset_0_0_100px_rgba(239,68,68,0.5)]",
        showHitFlash ? "opacity-100" : "opacity-0"
      )} />

      {/* Damage Flash Full Overlay (when taking damage) */}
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
