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
  const [showScoreboard, setShowScoreboard] = useState(false);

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
      
      if (update.isReloading === true) {
        setReloadStartTime(Date.now());
      } else if (update.isReloading === false) {
        setReloadStartTime(0);
      }

      return newState;
    });
  }, []);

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

  useEffect(() => {
    if (!gameStarted) return;
    
    const mockInterval = setInterval(() => {
      setRemotePlayers([
        {
          id: 'dummy1',
          nickname: 'ShadowBane',
          x: 150 * Math.sin(Date.now() / 1500),
          y: 150 * Math.cos(Date.now() / 1500),
          hp: 8,
          ammo: 3,
          isReloading: false,
          lastUpdated: Date.now(),
          angle: Math.sin(Date.now() / 2000) * Math.PI
        },
        {
          id: 'dummy2',
          nickname: 'VoidReaper',
          x: -120 * Math.cos(Date.now() / 1800),
          y: 80 * Math.sin(Date.now() / 1200),
          hp: 4,
          ammo: 1,
          isReloading: true,
          lastUpdated: Date.now(),
          angle: Math.PI / 4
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
      <div className="arcane-scanline" />
      
      <ArenaCanvas 
        localPlayer={localPlayer} 
        remotePlayers={remotePlayers} 
        onPlayerUpdate={updateLocalPlayer} 
      />
      
      <HUD 
        player={localPlayer} 
        remotePlayers={remotePlayers}
        reloadProgress={reloadProgress}
        showScoreboard={showScoreboard}
      />
      
      {/* HUD Accents */}
      <div className="absolute top-8 left-8 p-4 border-l-2 border-primary/40 bg-card/40 backdrop-blur-md pointer-events-none">
        <h1 className="text-xl font-black tracking-tighter text-primary">ARCANE ARENA</h1>
        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Protocol v4.2 // Sector Echo</p>
      </div>

      <div className="absolute top-8 right-8 text-right p-4 border-r-2 border-secondary/40 bg-card/40 backdrop-blur-md pointer-events-none">
        <div className="text-sm font-bold text-secondary">CONNECTED</div>
        <div className="text-[10px] text-muted-foreground font-mono">LATENCY: 12ms</div>
      </div>
    </div>
  );
};