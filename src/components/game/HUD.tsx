"use client";

import React from 'react';
import { Heart, Zap, Loader2, Users } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { PlayerState, PLAYER_MAX_HP, PLAYER_MAX_AMMO } from '@/lib/game-types';

interface HUDProps {
  player: PlayerState;
  remotePlayers: PlayerState[];
  reloadProgress: number;
  showScoreboard: boolean;
}

export const HUD: React.FC<HUDProps> = ({ player, remotePlayers, reloadProgress, showScoreboard }) => {
  const allPlayers = [player, ...remotePlayers];

  return (
    <div className="fixed inset-0 pointer-events-none">
      {/* Bottom HUD */}
      <div className="absolute bottom-0 left-0 right-0 p-8 flex justify-between items-end hud-gradient">
        {/* Local Player Info */}
        <div className="flex flex-col gap-3 w-64 pointer-events-auto">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xl font-black tracking-tighter text-primary italic uppercase">{player.nickname}</span>
            {player.isReloading && (
              <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-[0.2em] text-secondary animate-pulse">
                <Loader2 className="w-3 h-3 animate-spin" /> Reloading
              </span>
            )}
          </div>
          <div className="relative group">
            <div className="flex justify-between items-center mb-1">
              <div className="flex items-center gap-1 text-primary">
                <Heart className="w-4 h-4 fill-primary" />
                <span className="text-sm font-bold font-mono">{player.hp} / {PLAYER_MAX_HP}</span>
              </div>
              <span className="text-[10px] uppercase font-black tracking-widest opacity-40">Vitality Core</span>
            </div>
            <Progress 
              value={(player.hp / PLAYER_MAX_HP) * 100} 
              className="h-2.5 bg-muted/30 border border-primary/20 transition-all duration-300"
            />
          </div>
        </div>

        {/* Ammo & Reload */}
        <div className="flex flex-col items-end gap-3 w-64 pointer-events-auto">
          <div className="flex items-center gap-4 mb-2">
            {Array.from({ length: PLAYER_MAX_AMMO }).map((_, i) => (
              <div 
                key={i} 
                className={`w-4 h-10 rounded-sm border-2 skew-x-[-12deg] transition-all duration-300 ${
                  i < player.ammo 
                    ? 'bg-primary border-primary shadow-[0_0_15px_hsl(var(--primary))]' 
                    : 'bg-transparent border-muted opacity-20'
                }`}
              />
            ))}
          </div>
          
          <div className="relative w-full">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] uppercase font-black tracking-widest opacity-40">Mana Reserves</span>
              <div className="flex items-center gap-1 text-secondary">
                <Zap className="w-4 h-4 fill-secondary" />
                <span className="text-sm font-bold font-mono">{player.ammo} / {PLAYER_MAX_AMMO}</span>
              </div>
            </div>
            {player.isReloading ? (
              <Progress value={reloadProgress * 100} className="h-2 bg-muted/30 border border-secondary/20" />
            ) : (
               <div className="h-2 w-full bg-muted/20 border border-muted/30 rounded-full" />
            )}
          </div>
        </div>
      </div>

      {/* Scoreboard */}
      {showScoreboard && (
        <div className="absolute top-1/2 right-12 -translate-y-1/2 w-80 scoreboard-blur p-6 pointer-events-auto rounded-l-2xl shadow-2xl animate-in slide-in-from-right-4 duration-200">
          <div className="flex items-center gap-2 mb-6 border-b border-primary/20 pb-4">
            <Users className="text-primary w-5 h-5" />
            <h2 className="text-lg font-black tracking-tighter text-primary italic">ARENA ROSTER</h2>
          </div>
          <div className="space-y-6">
            {allPlayers.map((p) => (
              <div key={p.id} className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className={`text-sm font-bold uppercase tracking-wide ${p.id === player.id ? 'text-primary' : 'text-foreground/80'}`}>
                    {p.nickname} {p.id === player.id && "(You)"}
                  </span>
                  <span className="text-xs font-mono font-bold text-muted-foreground">{p.hp} HP</span>
                </div>
                <div className="h-1.5 w-full bg-muted/30 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-500 ${p.id === player.id ? 'bg-primary' : 'bg-secondary/60'}`} 
                    style={{ width: `${(p.hp / PLAYER_MAX_HP) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8 pt-4 border-t border-muted text-[10px] text-muted-foreground uppercase font-bold tracking-widest text-center">
            Press Tab to view scoreboard
          </div>
        </div>
      )}
    </div>
  );
};