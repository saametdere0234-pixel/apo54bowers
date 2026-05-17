
"use client";

import React, { useState, useEffect } from 'react';
import { Heart, Zap, Loader2, Skull, Timer, Trophy, Crown } from 'lucide-react';
import { 
  PlayerState, 
  PLAYER_MAX_HP, 
  PLAYER_MAX_AMMO, 
  RELOAD_TIME_MS, 
  ROUND_DURATION_MS,
  WINS_TO_VICTORY,
  SHOT_COOLDOWN_MS
} from '@/lib/game-types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface HUDProps {
  player: PlayerState;
  remotePlayers: PlayerState[];
  reloadStartTime: number;
  lastShotTime: number;
  showScoreboard: boolean;
  showEscMenu: boolean;
  onLeave: () => void;
  isTeamMode?: boolean;
  roundStartTime?: number;
  matchStartTime?: number;
  roomStatus?: string;
  roundWins?: Record<string, number>;
  draws?: number;
  lastWinner?: string;
  matchWinner?: string;
  onReturnToLobby: () => void;
  hostId?: string;
}

export const HUD: React.FC<HUDProps> = ({ 
  player, 
  remotePlayers, 
  reloadStartTime, 
  lastShotTime,
  showScoreboard, 
  showEscMenu,
  onLeave,
  isTeamMode,
  roundStartTime,
  matchStartTime,
  roomStatus,
  roundWins,
  draws,
  lastWinner,
  matchWinner,
  onReturnToLobby,
  hostId
}) => {
  const allPlayers = [player, ...remotePlayers];
  const isDead = player.hp <= 0;
  const [reloadProgress, setReloadProgress] = useState(0);
  const [shotCooldownProgress, setShotCooldownProgress] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_DURATION_MS / 1000);
  const [isShaking, setIsShaking] = useState(false);

  useEffect(() => {
    if (!player.isReloading || reloadStartTime === 0) {
      setReloadProgress(0);
      return;
    }
    
    let frame: number;
    const update = () => {
      const elapsed = Date.now() - reloadStartTime;
      const progress = Math.min(1, elapsed / RELOAD_TIME_MS);
      setReloadProgress(progress);
      if (progress < 1) {
        frame = requestAnimationFrame(update);
      }
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [player.isReloading, reloadStartTime]);

  useEffect(() => {
    if (lastShotTime === 0) return;
    
    let frame: number;
    const update = () => {
      const elapsed = Date.now() - lastShotTime;
      const progress = Math.min(1, elapsed / SHOT_COOLDOWN_MS);
      setShotCooldownProgress(progress);
      if (progress < 1) {
        frame = requestAnimationFrame(update);
      }
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [lastShotTime]);

  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && !isDead && roomStatus === 'playing') {
        const now = Date.now();
        if (now - lastShotTime < SHOT_COOLDOWN_MS && player.ammo > 0 && !player.isReloading) {
          setIsShaking(true);
          setTimeout(() => setIsShaking(false), 200);
        }
      }
    };
    window.addEventListener('mousedown', handleMouseDown);
    return () => window.removeEventListener('mousedown', handleMouseDown);
  }, [lastShotTime, isDead, roomStatus, player.ammo, player.isReloading]);

  useEffect(() => {
    if (!roundStartTime || roomStatus !== 'playing') {
      setTimeLeft(ROUND_DURATION_MS / 1000);
      return;
    }

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((roundStartTime + ROUND_DURATION_MS - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining <= 0) clearInterval(interval);
    }, 200);

    return () => clearInterval(interval);
  }, [roundStartTime, roomStatus]);

  const blueTeam = allPlayers.filter(p => p.team === 'blue');
  const redTeam = allPlayers.filter(p => p.team === 'red');

  const getWins = (id: string) => roundWins?.[id] || 0;
  const redWins = roundWins?.['team-red'] || 0;
  const blueWins = roundWins?.['team-blue'] || 0;

  const isMatchFinished = roomStatus === 'game-over';
  const isRoundOver = roomStatus === 'round-over';
  
  let notificationTitle = '';
  let notificationSubtitle = '';
  let notificationColor = '#FFFFFF';

  if (isRoundOver || isMatchFinished) {
    notificationTitle = isMatchFinished ? 'MATCH OVER' : 'ROUND OVER';
    
    if (isMatchFinished && matchWinner) {
      if (matchWinner === 'draw') {
        notificationSubtitle = "MATCH DRAWN!";
      } else {
        if (isTeamMode) {
          notificationSubtitle = `${matchWinner.toUpperCase()} TEAM IS THE CHAMPION`;
          notificationColor = matchWinner === 'red' ? '#FF5252' : '#64B5F6';
        } else {
          const winnerP = allPlayers.find(p => p.id === matchWinner);
          notificationSubtitle = `${winnerP?.nickname.toUpperCase() || 'WARRIOR'} IS THE CHAMPION`;
          notificationColor = winnerP?.color || '#FFFFFF';
        }
      }
    } else if (lastWinner === 'draw') {
      notificationSubtitle = "IT'S A DRAW!";
    } else if (lastWinner) {
      if (isTeamMode) {
        notificationSubtitle = `${lastWinner.toUpperCase()} TEAM WINS!`;
        notificationColor = lastWinner === 'red' ? '#FF5252' : '#64B5F6';
      } else {
        const winnerP = allPlayers.find(p => p.id === lastWinner);
        notificationSubtitle = `${winnerP?.nickname.toUpperCase() || 'WARRIOR'} WINS!`;
        notificationColor = winnerP?.color || '#FFFFFF';
      }
    }
  }

  const matchRemaining = matchStartTime ? matchStartTime - Date.now() : -1000;
  const showCountdown = matchRemaining > -1000 && roomStatus === 'playing';

  return (
    <div className={cn("fixed inset-0 pointer-events-none p-6 transition-all duration-300", 
      isDead && "bg-black/20",
      showEscMenu && "bg-black/30"
    )}>
      {/* Notifications Overlay */}
      {(isRoundOver || isMatchFinished) && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/60 pointer-events-auto animate-in fade-in duration-300">
           <h1 className="text-6xl md:text-8xl font-black text-white uppercase italic tracking-tighter mb-4 drop-shadow-[0_8px_0_rgba(0,0,0,0.5)] text-center">
            {notificationTitle}
           </h1>
           <h2 
            className="text-4xl md:text-6xl lg:text-7xl font-black uppercase italic tracking-tighter drop-shadow-[0_12px_0_rgba(0,0,0,0.8)] cartoon-border px-12 py-6 bg-white/5 backdrop-blur-sm text-center max-w-[90vw]"
            style={{ color: notificationColor, WebkitTextStroke: '3px black' }}
           >
            {notificationSubtitle}
           </h2>
           
           {isMatchFinished && (
             <Button 
                onClick={onReturnToLobby}
                className="mt-12 h-20 px-12 text-3xl font-black bg-primary text-black hover:scale-105 transition-transform cartoon-border cartoon-shadow uppercase italic"
             >
               Return to Lobby
             </Button>
           )}
        </div>
      )}

      {/* Match Countdown */}
      {showCountdown && (
        <div className="fixed inset-0 z-90 flex items-center justify-center bg-black/20">
           <div className="animate-in zoom-in-50 duration-200">
              {matchRemaining > 2000 ? (
                <span className="text-[20rem] font-black text-primary drop-shadow-[0_20px_0_rgba(0,0,0,1)]" style={{ WebkitTextStroke: '8px black' }}>3</span>
              ) : matchRemaining > 1000 ? (
                <span className="text-[20rem] font-black text-primary drop-shadow-[0_20px_0_rgba(0,0,0,1)]" style={{ WebkitTextStroke: '8px black' }}>2</span>
              ) : matchRemaining > 0 ? (
                <span className="text-[20rem] font-black text-primary drop-shadow-[0_20px_0_rgba(0,0,0,1)]" style={{ WebkitTextStroke: '8px black' }}>1</span>
              ) : (
                <span className="text-[25rem] font-black text-accent drop-shadow-[0_25px_0_rgba(0,0,0,1)] italic" style={{ WebkitTextStroke: '10px black' }}>GO!</span>
              )}
           </div>
        </div>
      )}

      {/* Timer & Round Indicators */}
      {roomStatus === 'playing' && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4">
           {isTeamMode && (
             <div className="flex gap-12 items-center bg-black/40 backdrop-blur-md px-8 py-3 rounded-full border-4 border-black cartoon-shadow">
                <div className="flex flex-col items-center gap-1">
                   <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">RED TEAM</span>
                   <div className="flex gap-2">
                    {Array.from({ length: WINS_TO_VICTORY }).map((_, i) => (
                      <div key={i} className={cn("w-5 h-5 rounded-md border-2 border-black rotate-3 transition-all", redWins > i ? "bg-red-500 scale-110 shadow-lg" : "bg-red-900/30")} />
                    ))}
                   </div>
                </div>
                <div className="w-[2px] h-10 bg-white/20" />
                <div className="flex flex-col items-center gap-1">
                   <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">BLUE TEAM</span>
                   <div className="flex gap-2">
                    {Array.from({ length: WINS_TO_VICTORY }).map((_, i) => (
                      <div key={i} className={cn("w-5 h-5 rounded-md border-2 border-black -rotate-3 transition-all", blueWins > i ? "bg-blue-500 scale-110 shadow-lg" : "bg-blue-900/30")} />
                    ))}
                   </div>
                </div>
             </div>
           )}

           <div className={cn(
             "hud-bubble px-6 py-2 flex items-center gap-3 transition-all duration-300",
             timeLeft <= 10 ? "bg-destructive text-destructive-foreground border-white scale-110 animate-shake" : "bg-white text-black"
           )}>
              <Timer className={cn("w-5 h-5", timeLeft <= 10 && "animate-pulse")} />
              <span className="text-3xl font-black tabular-nums">{timeLeft}</span>
           </div>
        </div>
      )}

      {showEscMenu && (
        <div className="absolute top-6 left-6 pointer-events-auto animate-in slide-in-from-top-4 duration-300">
          <Button 
            onClick={onLeave}
            variant="destructive"
            className="h-12 px-6 font-black cartoon-border cartoon-shadow uppercase italic text-lg hover:scale-105 active:scale-95 transition-transform"
          >
            Leave Game
          </Button>
        </div>
      )}

      {isDead && roomStatus === 'playing' && (
        <div className="absolute inset-x-0 bottom-32 flex flex-col items-center justify-center animate-in slide-in-from-bottom-8 duration-500">
           <div className="flex flex-col items-center gap-4">
              <div className="bg-destructive p-4 rounded-full border-4 border-black cartoon-shadow animate-bounce">
                <Skull className="w-12 h-12 text-white" />
              </div>
              <h1 className="text-7xl font-black text-destructive uppercase italic tracking-tighter animate-pulse">
                ELIMINATED
              </h1>
              <p className="text-destructive font-bold uppercase tracking-widest text-sm bg-black px-4 py-1 cartoon-border">
                Waiting for next round
              </p>
           </div>
        </div>
      )}

      {/* Main HUD Bottom */}
      <div className="absolute bottom-6 left-6 right-6 flex justify-between items-end">
        {!isDead ? (
          <div className="hud-bubble p-5 flex flex-col gap-2 w-72 pointer-events-auto cartoon-shadow">
            <div className="flex items-center justify-between">
              <span 
                className="text-2xl font-black tracking-tight uppercase flex items-center gap-2"
                style={{ color: player.color }}
              >
                {player.id === hostId && <Crown className="w-5 h-5 fill-primary text-black" />}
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

        {!isDead ? (
          <div className={cn(
            "hud-bubble p-5 flex flex-col gap-2 w-72 pointer-events-auto cartoon-shadow transition-transform",
            isShaking && "animate-shake"
          )}>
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
              {Array.from({ length: PLAYER_MAX_AMMO }).map((_, i) => {
                const isActive = !player.isReloading && i < player.ammo;
                const isCurrent = isActive && i === player.ammo - 1;
                const showCooldown = isCurrent && shotCooldownProgress < 1;

                return (
                  <div 
                    key={i} 
                    className={cn(
                      "relative w-10 h-10 rounded-xl border-4 transition-all duration-200 overflow-hidden",
                      isActive 
                        ? 'bg-primary border-black rotate-6 scale-110' 
                        : 'bg-muted border-black/20 opacity-30 -rotate-3'
                    )}
                  >
                    {showCooldown && (
                      <div 
                        className="absolute inset-0 bg-black/40"
                        style={{ height: `${(1 - shotCooldownProgress) * 100}%` }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {player.isReloading && (
               <div className="h-3 w-full bg-muted cartoon-border overflow-hidden rounded-full">
                  <div 
                    className="h-full bg-secondary"
                    style={{ width: `${reloadProgress * 100}%` }}
                  />
               </div>
            )}
          </div>
        ) : <div />}
      </div>

      {/* Scoreboard */}
      {showScoreboard && (
        <div className="fixed top-1/2 right-6 -translate-y-1/2 flex flex-col gap-4 pointer-events-auto w-72 animate-in slide-in-from-right duration-300">
          {!isTeamMode ? (
            <div className="hud-bubble p-5 cartoon-shadow">
              <h2 className="text-lg font-black uppercase tracking-tighter mb-4 text-center border-b-4 border-black pb-2">Contenders</h2>
              <div className="space-y-4">
                {allPlayers.map((p) => {
                  const pIsDead = p.hp <= 0;
                  const playerWins = getWins(p.id);
                  const isRoomHost = p.id === hostId;
                  return (
                    <div key={p.id} className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <div className="flex flex-col">
                          <span 
                            className={cn(
                              "text-xs font-black uppercase tracking-wide flex items-center gap-1",
                              pIsDead && "line-through opacity-40 decoration-4 decoration-destructive"
                            )}
                            style={{ color: !pIsDead ? p.color : undefined }}
                          >
                            {isRoomHost && <Crown className="w-3 h-3 fill-primary text-black" />}
                            {p.nickname} {p.id === player.id && "⭐"}
                          </span>
                          <div className="flex gap-1 mt-1">
                            {Array.from({ length: WINS_TO_VICTORY }).map((_, i) => (
                              <div 
                                key={i}
                                className={cn(
                                  "w-3 h-3 rounded-sm border-2 transition-all",
                                  playerWins > i ? "bg-black border-black scale-110" : "bg-transparent border-black/10"
                                )}
                              />
                            ))}
                          </div>
                        </div>
                        {!pIsDead ? (
                          <span className="text-[10px] font-black">{p.hp} HP</span>
                        ) : (
                          <span className="text-[8px] font-black text-destructive uppercase tracking-widest italic">Eliminated</span>
                        )}
                      </div>
                      {!pIsDead && (
                        <div className="h-2 w-full bg-muted cartoon-border rounded-full overflow-hidden">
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
              {/* Team Scores Card */}
              <div className="hud-bubble p-5 border-black cartoon-shadow">
                <div className="text-center border-b-4 border-black pb-2 mb-4">
                  <h2 className="text-lg font-black uppercase tracking-tighter">Match Score</h2>
                  <div className="flex items-center justify-center gap-4 mt-2">
                    <div className="flex flex-col items-center">
                      <span className="text-3xl font-black text-red-600">{redWins}</span>
                      <span className="text-[8px] font-bold opacity-50 uppercase">RED</span>
                    </div>
                    <span className="text-xl font-black opacity-20">VS</span>
                    <div className="flex flex-col items-center">
                      <span className="text-3xl font-black text-blue-600">{blueWins}</span>
                      <span className="text-[8px] font-bold opacity-50 uppercase">BLUE</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  {/* Red Team Roster */}
                  <div className="space-y-2">
                    <h3 className="text-[10px] font-black text-red-500 uppercase tracking-widest flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-500" /> RED TEAM
                    </h3>
                    <div className="space-y-3">
                      {redTeam.map((p) => {
                        const pIsDead = p.hp <= 0;
                        const isRoomHost = p.id === hostId;
                        return (
                          <div key={p.id} className="space-y-1">
                            <div className="flex justify-between items-center">
                              <span className={cn("text-[11px] font-black uppercase flex items-center gap-1", pIsDead && "opacity-40")}>
                                {isRoomHost && <Crown className="w-2.5 h-2.5 fill-primary text-black" />}
                                {p.nickname}
                              </span>
                              <span className={cn("text-[10px] font-black", pIsDead ? "text-destructive" : "text-black")}>
                                {pIsDead ? "DEAD" : `${p.hp} HP`}
                              </span>
                            </div>
                            <div className="h-1.5 w-full bg-red-100 rounded-full overflow-hidden border border-red-200">
                               <div className="h-full bg-red-500 transition-all duration-500" style={{ width: `${(p.hp/PLAYER_MAX_HP)*100}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Blue Team Roster */}
                  <div className="space-y-2">
                    <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-widest flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500" /> BLUE TEAM
                    </h3>
                    <div className="space-y-3">
                      {blueTeam.map((p) => {
                        const pIsDead = p.hp <= 0;
                        const isRoomHost = p.id === hostId;
                        return (
                          <div key={p.id} className="space-y-1">
                            <div className="flex justify-between items-center">
                              <span className={cn("text-[11px] font-black uppercase flex items-center gap-1", pIsDead && "opacity-40")}>
                                {isRoomHost && <Crown className="w-2.5 h-2.5 fill-primary text-black" />}
                                {p.nickname}
                              </span>
                              <span className={cn("text-[10px] font-black", pIsDead ? "text-destructive" : "text-black")}>
                                {pIsDead ? "DEAD" : `${p.hp} HP`}
                              </span>
                            </div>
                            <div className="h-1.5 w-full bg-blue-100 rounded-full overflow-hidden border border-blue-200">
                               <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${(p.hp/PLAYER_MAX_HP)*100}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="hud-bubble p-4 bg-muted border-black/10 cartoon-shadow animate-in slide-in-from-right duration-500">
             <div className="flex flex-col items-center justify-center gap-1">
                <h3 className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40">Stalemates</h3>
                <div className="flex gap-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div 
                      key={i}
                      className={cn(
                        "w-4 h-4 rounded border-2 transition-all",
                        (draws || 0) > i ? "bg-black border-black scale-110" : "bg-transparent border-black/10"
                      )}
                    />
                  ))}
                </div>
                <span className="text-[8px] font-bold opacity-30 mt-1 uppercase italic">3 draws end the match</span>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};
