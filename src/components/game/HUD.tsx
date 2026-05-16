"use client";

import React from 'react';
import { Heart, Zap, Loader2 } from 'lucide-react';
import { PlayerState, PLAYER_MAX_HP, PLAYER_MAX_AMMO } from '@/lib/game-types';
import { cn } from '@/lib/utils';

interface HUDProps {
  player: PlayerState;
  remotePlayers: PlayerState[];
  reloadProgress: number;
  showScoreboard: boolean;
}

export const HUD: React.FC<HUDProps> = ({ player, remotePlayers, reloadProgress, showScoreboard }) => {
  const allPlayers = [player, ...remotePlayers];

  return (
    <div className="fixed inset-0 pointer-events-none p-6">
      {/* Bottom HUD */}
      <div className="absolute bottom-6 left-6 right-6 flex justify-between items-end">
        {/* Local Player Info */}
        <div className="hud-bubble p-5 flex flex-col gap-2 w-72 pointer-events-auto cartoon-shadow">
          <div className="flex items-center justify-between">
            <span 
              className="text-2xl font-black tracking-tight uppercase"
              style={{ color: player.color }}
            >
              {player.nickname}
            </span>
          </div>
          
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider">
              <span className="flex items-center gap-1"><Heart className="w-4 h-4 fill-destructive text-destructive" /> HEALTH</span>
              <span>{Math.max(0, player.hp)} / {PLAYER_MAX_HP}</span>
            </div>
            <div className="h-4 w-full bg-muted cartoon-border overflow-hidden rounded-full">
               <div 
                className="h-full transition-all duration-300"
                style={{ 
                  width: `${(Math.max(0, player.hp) / PLAYER_MAX_HP) * 100}%`,
                  backgroundColor: player.color 
                }}
               />
            </div>
          </div>
        </div>

        {/* Ammo & Reload */}
        <div className="hud-bubble p-5 flex flex-col gap-2 w-72 pointer-events-auto cartoon-shadow">
          <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider mb-2">
            <span className="flex items-center gap-1">
              <Zap className="w-4 h-4 fill-primary text-primary" /> 
              {player.isReloading ? (
                <span className="text-secondary flex items-center gap-2 animate-pulse">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  RELOADING
                </span>
              ) : "AMMO"}
            </span>
            <span>{player.ammo} / {PLAYER_MAX_AMMO}</span>
          </div>
          
          <div className="flex gap-2 justify-center mb-3">
            {Array.from({ length: PLAYER_MAX_AMMO }).map((_, i) => (
              <div 
                key={i} 
                className={`w-10 h-10 rounded-xl border-4 transition-all duration-200 ${
                  i < player.ammo 
                    ? 'bg-primary border-black rotate-6 scale-110' 
                    : 'bg-muted border-black/20 opacity-30 -rotate-3'
                }`}
              />
            ))}
          </div>

          {player.isReloading && (
             <div className="h-3 w-full bg-muted cartoon-border overflow-hidden rounded-full">
                <div 
                  className="h-full bg-secondary transition-all"
                  style={{ width: `${reloadProgress * 100}%` }}
                />
             </div>
          )}
        </div>
      </div>

      {/* Scoreboard */}
      {showScoreboard && (
        <div className="absolute top-1/2 right-12 -translate-y-1/2 w-80 hud-bubble p-6 pointer-events-auto cartoon-shadow animate-in slide-in-from-right duration-300">
          <div className="space-y-6">
            {allPlayers.map((p) => {
              const isDead = p.hp <= 0;
              return (
                <div key={p.id} className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span 
                      className={cn(
                        "text-sm font-black uppercase tracking-wide",
                        isDead && "line-through opacity-40 decoration-4 decoration-destructive"
                      )}
                      style={{ color: !isDead ? p.color : undefined }}
                    >
                      {p.nickname} {p.id === player.id && "⭐"}
                    </span>
                    {!isDead && <span className="text-xs font-black">{p.hp} HP</span>}
                  </div>
                  {!isDead && (
                    <div className="h-3 w-full bg-muted cartoon-border rounded-full overflow-hidden">
                      <div 
                        className="h-full transition-all duration-500"
                        style={{ 
                          width: `${(p.hp / PLAYER_MAX_HP) * 100}%`,
                          backgroundColor: p.color
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
