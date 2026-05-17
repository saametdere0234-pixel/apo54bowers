
"use client";

import React, { useState, useEffect } from 'react';
import { Heart, Zap, Loader2, Skull } from 'lucide-react';
import { PlayerState, PLAYER_MAX_HP, PLAYER_MAX_AMMO, RELOAD_TIME_MS } from '@/lib/game-types';
import { cn } from '@/lib/utils';

interface HUDProps {
  player: PlayerState;
  remotePlayers: PlayerState[];
  reloadStartTime: number;
  showScoreboard: boolean;
  isTeamMode?: boolean;
}

export const HUD: React.FC<HUDProps> = ({ player, remotePlayers, reloadStartTime, showScoreboard, isTeamMode }) => {
  const allPlayers = [player, ...remotePlayers];
  const isDead = player.hp <= 0;
  const [localProgress, setLocalProgress] = useState(0);

  useEffect(() => {
    if (!player.isReloading || reloadStartTime === 0) {
      setLocalProgress(0);
      return;
    }
    
    let frame: number;
    const update = () => {
      const elapsed = Date.now() - reloadStartTime;
      const progress = Math.min(1, elapsed / RELOAD_TIME_MS);
      setLocalProgress(progress);
      if (progress < 1) {
        frame = requestAnimationFrame(update);
      }
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [player.isReloading, reloadStartTime]);

  const blueTeam = allPlayers.filter(p => p.team === 'blue');
  const redTeam = allPlayers.filter(p => p.team === 'red');

  return (
    <div className={cn("fixed inset-0 pointer-events-none p-6 transition-colors duration-1000", isDead && "bg-black/20")}>
      {/* Death Overlay */}
      {isDead && (
        <div className="absolute inset-x-0 bottom-32 flex flex-col items-center justify-center animate-in slide-in-from-bottom-8 duration-500">
           <div className="flex flex-col items-center gap-4">
              <div className="bg-destructive p-4 rounded-full border-4 border-black cartoon-shadow animate-bounce">
                <Skull className="w-12 h-12 text-white" />
              </div>
              <h1 className="text-7xl font-black text-destructive uppercase italic tracking-tighter animate-pulse">
                ELIMINATED
              </h1>
              <p className="text-destructive font-bold uppercase tracking-widest text-sm bg-black px-4 py-1 cartoon-border">
                Your journey ends here
              </p>
           </div>
        </div>
      )}

      {/* Bottom HUD */}
      <div className="absolute bottom-6 left-6 right-6 flex justify-between items-end">
        {/* Local Player Info */}
        {!isDead ? (
          <div className="hud-bubble p-5 flex flex-col gap-2 w-72 pointer-events-auto cartoon-shadow">
            <div className="flex items-center justify-between">
              <span 
                className="text-2xl font-black tracking-tight uppercase"
                style={{ color: player.color }}
              >
                {player.nickname}
              </span>
              {isTeamMode && (
                <span className={cn(
                  "text-[10px] font-black px-2 py-0.5 rounded-full border-2",
                  player.team === 'red' ? "bg-red-500 text-white border-red-700" : "bg-blue-500 text-white border-blue-700"
                )}>
                  {player.team?.toUpperCase()} TEAM
                </span>
              )}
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
        ) : <div />}

        {/* Ammo & Reload */}
        {!isDead ? (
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
              <span>{player.isReloading ? "0" : player.ammo} / {PLAYER_MAX_AMMO}</span>
            </div>
            
            <div className="flex gap-2 justify-center mb-3">
              {Array.from({ length: PLAYER_MAX_AMMO }).map((_, i) => (
                <div 
                  key={i} 
                  className={cn(
                    "w-10 h-10 rounded-xl border-4 transition-all duration-200",
                    !player.isReloading && i < player.ammo 
                      ? 'bg-primary border-black rotate-6 scale-110' 
                      : 'bg-muted border-black/20 opacity-30 -rotate-3'
                  )}
                />
              ))}
            </div>

            {player.isReloading && (
               <div className="h-3 w-full bg-muted cartoon-border overflow-hidden rounded-full">
                  <div 
                    className="h-full bg-secondary"
                    style={{ width: `${localProgress * 100}%` }}
                  />
               </div>
            )}
          </div>
        ) : <div />}
      </div>

      {/* Scoreboard */}
      {showScoreboard && (
        <div className={cn(
          "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex gap-8 pointer-events-auto",
          !isTeamMode ? "w-80" : "w-[48rem]"
        )}>
          {!isTeamMode ? (
            <div className="flex-1 hud-bubble p-6 cartoon-shadow animate-in zoom-in-95 duration-300">
              <h2 className="text-xl font-black uppercase tracking-tighter mb-4 text-center border-b-4 border-black pb-2">Warriors</h2>
              <div className="space-y-6">
                {allPlayers.map((p) => {
                  const pIsDead = p.hp <= 0;
                  return (
                    <div key={p.id} className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span 
                          className={cn(
                            "text-sm font-black uppercase tracking-wide",
                            pIsDead && "line-through opacity-40 decoration-4 decoration-destructive"
                          )}
                          style={{ color: !pIsDead ? p.color : undefined }}
                        >
                          {p.nickname} {p.id === player.id && "⭐"}
                        </span>
                        {!pIsDead ? (
                          <span className="text-xs font-black">{p.hp} HP</span>
                        ) : (
                          <span className="text-[10px] font-black text-destructive uppercase tracking-widest italic">Eliminated</span>
                        )}
                      </div>
                      {!pIsDead && (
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
          ) : (
            <>
              {/* Blue Team Scoreboard (Left) */}
              <div className="flex-1 hud-bubble p-6 border-blue-500/50 cartoon-shadow animate-in slide-in-from-left-8 duration-300">
                <h2 className="text-xl font-black uppercase tracking-tighter mb-4 text-center border-b-4 border-blue-500 pb-2 text-blue-600">Blue Team</h2>
                <div className="space-y-6">
                  {blueTeam.length === 0 ? (
                    <p className="text-center text-[10px] font-black opacity-30 uppercase py-4">No Blue Warriors</p>
                  ) : blueTeam.map((p) => {
                    const pIsDead = p.hp <= 0;
                    return (
                      <div key={p.id} className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span 
                            className={cn(
                              "text-sm font-black uppercase tracking-wide",
                              pIsDead && "line-through opacity-40 decoration-4 decoration-destructive"
                            )}
                            style={{ color: !pIsDead ? p.color : undefined }}
                          >
                            {p.nickname} {p.id === player.id && "⭐"}
                          </span>
                          {!pIsDead ? (
                            <span className="text-xs font-black">{p.hp} HP</span>
                          ) : (
                            <span className="text-[10px] font-black text-destructive uppercase tracking-widest italic">Eliminated</span>
                          )}
                        </div>
                        {!pIsDead && (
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

              {/* Red Team Scoreboard (Right) */}
              <div className="flex-1 hud-bubble p-6 border-red-500/50 cartoon-shadow animate-in slide-in-from-right-8 duration-300">
                <h2 className="text-xl font-black uppercase tracking-tighter mb-4 text-center border-b-4 border-red-500 pb-2 text-red-600">Red Team</h2>
                <div className="space-y-6">
                  {redTeam.length === 0 ? (
                    <p className="text-center text-[10px] font-black opacity-30 uppercase py-4">No Red Warriors</p>
                  ) : redTeam.map((p) => {
                    const pIsDead = p.hp <= 0;
                    return (
                      <div key={p.id} className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span 
                            className={cn(
                              "text-sm font-black uppercase tracking-wide",
                              pIsDead && "line-through opacity-40 decoration-4 decoration-destructive"
                            )}
                            style={{ color: !pIsDead ? p.color : undefined }}
                          >
                            {p.nickname} {p.id === player.id && "⭐"}
                          </span>
                          {!pIsDead ? (
                            <span className="text-xs font-black">{p.hp} HP</span>
                          ) : (
                            <span className="text-[10px] font-black text-destructive uppercase tracking-widest italic">Eliminated</span>
                          )}
                        </div>
                        {!pIsDead && (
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
            </>
          )}
        </div>
      )}
    </div>
  );
};
