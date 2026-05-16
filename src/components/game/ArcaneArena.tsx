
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
import { db } from '@/lib/firebase';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  serverTimestamp
} from 'firebase/firestore';

export const ArcaneArena: React.FC = () => {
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

  const handleJoinGame = (room: RoomData, nickname: string, color: string) => {
    const playerId = Math.random().toString(36).substr(2, 9);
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

    // Register player in the room subcollection
    const playerRef = doc(db, 'rooms', room.id, 'players', playerId);
    setDoc(playerRef, initialPlayer);

    setGameState('playing');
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
            setLocalPlayer(prev => prev ? { ...prev, hp: data.hp } : null);
          }
        }
      });
      setRemotePlayers(others);
    });

    // Cleanup on disconnect
    const handleBeforeUnload = () => {
      const playerRef = doc(db, 'rooms', currentRoomId, 'players', localPlayer.id);
      deleteDoc(playerRef);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      unsubscribe();
      window.removeEventListener('beforeunload', handleBeforeUnload);
      handleBeforeUnload();
    };
  }, [currentRoomId, localPlayer?.id]);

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
            });
          }
          updateTimeoutRef.current = null;
        }, 50); // 20fps sync
      }

      return newState;
    });
  }, [currentRoomId]);

  const handleEnemyHit = useCallback((enemyId: string, damage: number) => {
    if (!currentRoomId) return;
    
    // Update HP in Firestore for the enemy
    const enemyRef = doc(db, 'rooms', currentRoomId, 'players', enemyId);
    const target = remotePlayers.find(p => p.id === enemyId);
    if (target) {
      const newHp = Math.max(0, target.hp - damage);
      updateDoc(enemyRef, { hp: newHp });
    }

    // Trigger hit flash (edges)
    setShowHitFlash(true);
    setTimeout(() => setShowHitFlash(false), 150);
  }, [currentRoomId, remotePlayers]);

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
      <div className="arcane-scanline" />
      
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
