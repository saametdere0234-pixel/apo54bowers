"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { Lobby } from './Lobby';
import { ArenaCanvas } from './ArenaCanvas';
import { HUD } from './HUD';
import { 
  PlayerState, 
  PLAYER_MAX_HP, 
  PLAYER_MAX_AMMO,
  RELOAD_TIME_MS
} from '@/lib/game-types';

export const ArcaneArena: React.FC = () => {
  const [gameStarted, setGameStarted] = useState(false);
  const [localPlayer, setLocalPlayer] = useState<PlayerState | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<PlayerState[]>([]);
  const [reloadStartTime, setReloadStartTime] = useState(0);

  const handleJoin = (nickname: string) => {
    const id = Math.random().toString(36).substr(2, 9);
    setLocalPlayer({
      id,
      nickname,
      x: 0,
      y: 0,
      hp: PLAYER_MAX_HP,
      ammo: PLAYER_MAX_AMMO,
      isReloading: false,
      lastUpdated: Date.now(),
      angle: 0
    });
    setGameStarted(true);
  };

  const updateLocalPlayer = useCallback((update: Partial<PlayerState>) => {
    setLocalPlayer(prev => {
      if (!prev) return null;
      const newState = { ...prev, ...update, lastUpdated: Date.now() };
      
      // Tracking reload progress for HUD
      if (update.isReloading === true) {
        setReloadStartTime(Date.now());
      } else if (update.isReloading === false) {
        setReloadStartTime(0);
      }

      return newState;
    });
  }, []);

  // Simulate remote players for visual effect in this demo environment
  useEffect(() => {
    if (!gameStarted) return;
    
    // In a real implementation, we would listen to Firebase collection here
    // const unsubscribe = onSnapshot(collection(db, 'players'), (snapshot) => { ... });
    
    const mockInterval = setInterval(() => {
      setRemotePlayers([
        {
          id: 'dummy1',
          nickname: 'ShadowBane',
          x: 100 * Math.sin(Date.now() / 1000),
          y: 100 * Math.cos(Date.now() / 1000),
          hp: 10,
          ammo: 3,
          isReloading: false,
          lastUpdated: Date.now(),
          angle: Math.sin(Date.now() / 2000) * Math.PI
        }
      ]);
    }, 100);

    return () => clearInterval(mockInterval);
  }, [gameStarted]);

  if (!gameStarted || !localPlayer) {
    return <Lobby onJoin={handleJoin} />;
  }

  const reloadProgress = localPlayer.isReloading 
    ? Math.min(1, (Date.now() - reloadStartTime) / RELOAD_TIME_MS) 
    : 0;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-background">
      <ArenaCanvas 
        localPlayer={localPlayer} 
        remotePlayers={remotePlayers} 
        onPlayerUpdate={updateLocalPlayer} 
      />
      <HUD 
        player={localPlayer} 
        reloadProgress={reloadProgress}
      />
      
      {/* Decorative Overlays */}
      <div className="absolute top-8 left-8 p-4 border-l-2 border-primary/40 bg-card/40 backdrop-blur-md">
        <h1 className="text-xl font-black tracking-tighter text-primary">ARCANE ARENA</h1>
        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Alpha 0.1.0 // Sector 7G</p>
      </div>

      <div className="absolute top-8 right-8 text-right p-4 border-r-2 border-secondary/40 bg-card/40 backdrop-blur-md">
        <div className="text-sm font-bold text-secondary">LIVE SESSION</div>
        <div className="text-[10px] text-muted-foreground font-mono">MS: 24 | FPS: 60</div>
      </div>
    </div>
  );
};
