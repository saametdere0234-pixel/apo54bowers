"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Lobby } from './Lobby';
import { ArenaCanvas } from './ArenaCanvas';
import { HUD } from './HUD';
import { 
  PlayerState, 
  PLAYER_MAX_HP, 
  PLAYER_MAX_AMMO,
  RELOAD_TIME_MS
} from '@/lib/game-types';
import { cn } from '@/lib/utils';

export const ArcaneArena: React.FC = () => {
  const [gameStarted, setGameStarted] = useState(false);
  const [localPlayer, setLocalPlayer] = useState<PlayerState | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<PlayerState[]>([]);
  const [reloadStartTime, setReloadStartTime] = useState(0);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [showHitFlash, setShowHitFlash] = useState(false);
  const [showDamageFlash, setShowDamageFlash] = useState(false);
  
  const lastHpRef = useRef<number>(PLAYER_MAX_HP);

  const handleJoin = (nickname: string, color: string) => {
    const id = Math.random().toString(36).substr(2, 9);
    const initialPlayer = {
      id,
      nickname,
      x: 0,
      y: 0,
      hp: PLAYER_MAX_HP,
      ammo: PLAYER_MAX_AMMO,
      isReloading: false,
      lastUpdated: Date.now(),
      angle: 0,
      color
    };
    setLocalPlayer(initialPlayer);
    lastHpRef.current = initialPlayer.hp;

    setRemotePlayers([
      {
        id: 'dummy1',
        nickname: 'ShadowBane',
        x: 0,
        y: 0,
        hp: PLAYER_MAX_HP,
        ammo: PLAYER_MAX_AMMO,
        isReloading: false,
        lastUpdated: Date.now(),
        angle: 0,
        color: '#FF0000'
      },
      {
        id: 'dummy2',
        nickname: 'VoidReaper',
        x: 0,
        y: 0,
        hp: PLAYER_MAX_HP,
        ammo: PLAYER_MAX_AMMO,
        isReloading: false,
        lastUpdated: Date.now(),
        angle: 0,
        color: '#9C27B0'
      }
    ]);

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

      // Detect damage for full screen flash
      if (newState.hp < lastHpRef.current) {
        setShowDamageFlash(true);
        setTimeout(() => setShowDamageFlash(false), 200);
      }
      lastHpRef.current = newState.hp;

      return newState;
    });
  }, []);

  const handleEnemyHit = useCallback((enemyId: string, damage: number) => {
    setRemotePlayers(prev => prev.map(rp => {
      if (rp.id === enemyId) {
        const newHp = Math.max(0, rp.hp - damage);
        return { ...rp, hp: newHp };
      }
      return rp;
    }));

    // Trigger hit flash (edges)
    setShowHitFlash(true);
    setTimeout(() => setShowHitFlash(false), 150);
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
      setRemotePlayers(prev => prev.map(rp => {
        if (rp.hp <= 0) return rp;
        
        if (rp.id === 'dummy1') {
          return {
            ...rp,
            x: 150 * Math.sin(Date.now() / 1500),
            y: 150 * Math.cos(Date.now() / 1500),
            angle: Math.sin(Date.now() / 2000) * Math.PI,
            lastUpdated: Date.now()
          };
        } else {
          return {
            ...rp,
            x: -120 * Math.cos(Date.now() / 1800),
            y: 80 * Math.sin(Date.now() / 1200),
            angle: Math.PI / 4,
            lastUpdated: Date.now()
          };
        }
      }));

      // Occasionally simulate the player taking damage (every ~10 seconds)
      if (Math.random() < 0.01) {
        setLocalPlayer(prev => {
          if (!prev) return null;
          const newHp = Math.max(0, prev.hp - 1);
          if (newHp < lastHpRef.current) {
            setShowDamageFlash(true);
            setTimeout(() => setShowDamageFlash(false), 200);
          }
          lastHpRef.current = newHp;
          return { ...prev, hp: newHp };
        });
      }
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
