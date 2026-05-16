"use client";

import React from 'react';
import { Heart, Zap, Loader2 } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { PlayerState, PLAYER_MAX_HP, PLAYER_MAX_AMMO } from '@/lib/game-types';

interface HUDProps {
  player: PlayerState;
  reloadProgress: number; // 0 to 1
}

export const HUD: React.FC<HUDProps> = ({ player, reloadProgress }) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 p-8 flex justify-between items-end pointer-events-none hud-gradient">
      {/* Health and Nickname */}
      <div className="flex flex-col gap-3 w-64 pointer-events-auto">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xl font-bold tracking-tight text-primary">{player.nickname}</span>
          {player.isReloading && (
            <span className="flex items-center gap-1 text-xs uppercase tracking-widest text-secondary animate-pulse">
              <Loader2 className="w-3 h-3 animate-spin" /> Reloading
            </span>
          )}
        </div>
        <div className="relative group">
          <div className="flex justify-between items-center mb-1">
            <div className="flex items-center gap-1 text-primary">
              <Heart className="w-4 h-4 fill-primary" />
              <span className="text-sm font-semibold">{player.hp} / {PLAYER_MAX_HP}</span>
            </div>
            <span className="text-[10px] uppercase opacity-50 font-bold">Health</span>
          </div>
          <Progress 
            value={(player.hp / PLAYER_MAX_HP) * 100} 
            className="h-2 bg-muted transition-all duration-300"
          />
        </div>
      </div>

      {/* Ammo Display */}
      <div className="flex flex-col items-end gap-3 w-64 pointer-events-auto">
        <div className="flex items-center gap-4 mb-2">
          {Array.from({ length: PLAYER_MAX_AMMO }).map((_, i) => (
            <div 
              key={i} 
              className={`w-3 h-8 rounded-full border-2 transition-all duration-300 ${
                i < player.ammo 
                  ? 'bg-primary border-primary shadow-[0_0_10px_hsl(var(--primary))]' 
                  : 'bg-transparent border-muted opacity-30'
              }`}
            />
          ))}
        </div>
        
        <div className="relative w-full">
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px] uppercase opacity-50 font-bold">Ammo</span>
            <div className="flex items-center gap-1 text-secondary">
              <Zap className="w-4 h-4" />
              <span className="text-sm font-semibold">{player.ammo} / {PLAYER_MAX_AMMO}</span>
            </div>
          </div>
          {player.isReloading ? (
            <Progress value={reloadProgress * 100} className="h-1.5 bg-muted" />
          ) : (
             <div className="h-1.5 w-full bg-muted/20 rounded-full" />
          )}
        </div>
      </div>
    </div>
  );
};
