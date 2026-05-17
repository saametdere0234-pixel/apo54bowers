
"use client";

import React from 'react';
import { PlayerState, RoomData } from '@/lib/game-types';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Shield, ShieldCheck, ArrowRightLeft, User, Loader2, Play, Crown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PreGameLobbyProps {
  room: RoomData;
  localPlayer: PlayerState;
  remotePlayers: PlayerState[];
  onLeave: () => void;
  onStart: () => void;
  onSwitchTeam: (team: 'red' | 'blue') => void;
}

export const PreGameLobby: React.FC<PreGameLobbyProps> = ({
  room,
  localPlayer,
  remotePlayers,
  onLeave,
  onStart,
  onSwitchTeam
}) => {
  const allPlayers = [localPlayer, ...remotePlayers];
  const isHost = localPlayer.id === room.hostId;
  
  const redTeam = allPlayers.filter(p => p.team === 'red');
  const blueTeam = allPlayers.filter(p => p.team === 'blue');
  const isBalanced = redTeam.length === blueTeam.length && allPlayers.length > 0;
  
  // Requirement: Team mode requires exactly 4 players (2v2) and balance. 
  // FFA mode requires at least 2 players.
  const canStart = room.isTeamMode 
    ? (allPlayers.length === 4 && isBalanced)
    : allPlayers.length >= 2;

  const startWarning = room.isTeamMode
    ? allPlayers.length < 4 ? "Need 4 players for teams" : !isBalanced ? "Teams are unbalanced" : null
    : allPlayers.length < 2 ? "Need 2+ players to start" : null;

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#E1F5FE] pattern-dots relative">
      <Card className="w-full max-w-2xl cartoon-border cartoon-shadow bg-white animate-in zoom-in-95">
        <CardHeader className="text-center border-b-4 border-black pb-6">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Shield className="w-6 h-6 text-primary fill-primary" />
            <CardTitle className="text-3xl font-black uppercase italic tracking-tighter">{room.name}</CardTitle>
          </div>
          <p className="font-bold text-xs uppercase tracking-widest opacity-50">
            {room.isTeamMode ? '2v2 Team Battle' : 'Free-for-All Arena'} • {allPlayers.length} / {room.maxPlayers} Players
          </p>
        </CardHeader>

        <CardContent className="py-8 space-y-8">
          {room.isTeamMode ? (
            <div className="grid grid-cols-2 gap-8">
              {/* Blue Team Column */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b-4 border-blue-500 pb-2">
                  <h3 className="font-black text-blue-600 uppercase italic">Blue Team</h3>
                  <span className="text-xs font-black bg-blue-100 px-2 rounded-full">{blueTeam.length}</span>
                </div>
                <div className="space-y-2 h-40 overflow-y-auto">
                  {blueTeam.map(p => (
                    <div key={p.id} className="flex items-center gap-2 bg-blue-50 p-2 rounded-xl border-2 border-blue-200">
                      <div className="w-3 h-3 rounded-full border border-black" style={{ backgroundColor: p.color }} />
                      <span className="text-xs font-bold uppercase truncate flex items-center gap-2">
                        {p.nickname} 
                        {p.id === room.hostId && <Crown className="w-3 h-3 fill-primary text-black" />}
                      </span>
                    </div>
                  ))}
                  {blueTeam.length === 0 && <p className="text-[10px] italic opacity-30 uppercase text-center py-4">No Blue Warriors</p>}
                </div>
                {localPlayer.team !== 'blue' && (
                  <Button 
                    onClick={() => onSwitchTeam('blue')}
                    className="w-full h-8 bg-blue-500 hover:bg-blue-600 text-white font-black cartoon-border text-[10px] uppercase gap-2"
                  >
                    <ArrowRightLeft className="w-3 h-3" /> Join Blue
                  </Button>
                )}
              </div>

              {/* Red Team Column */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b-4 border-red-500 pb-2">
                  <h3 className="font-black text-red-600 uppercase italic">Red Team</h3>
                  <span className="text-xs font-black bg-red-100 px-2 rounded-full">{redTeam.length}</span>
                </div>
                <div className="space-y-2 h-40 overflow-y-auto">
                  {redTeam.map(p => (
                    <div key={p.id} className="flex items-center gap-2 bg-red-50 p-2 rounded-xl border-2 border-red-200">
                      <div className="w-3 h-3 rounded-full border border-black" style={{ backgroundColor: p.color }} />
                      <span className="text-xs font-bold uppercase truncate flex items-center gap-2">
                        {p.nickname} 
                        {p.id === room.hostId && <Crown className="w-3 h-3 fill-primary text-black" />}
                      </span>
                    </div>
                  ))}
                  {redTeam.length === 0 && <p className="text-[10px] italic opacity-30 uppercase text-center py-4">No Red Warriors</p>}
                </div>
                {localPlayer.team !== 'red' && (
                  <Button 
                    onClick={() => onSwitchTeam('red')}
                    className="w-full h-8 bg-red-500 hover:bg-red-600 text-white font-black cartoon-border text-[10px] uppercase gap-2"
                  >
                    <ArrowRightLeft className="w-3 h-3" /> Join Red
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <h3 className="font-black text-black uppercase italic border-b-4 border-black pb-2">Arena Entry List</h3>
              <div className="grid grid-cols-2 gap-4">
                {allPlayers.map(p => (
                  <div key={p.id} className="flex items-center gap-3 bg-muted/30 p-4 rounded-2xl border-2 border-black/10">
                    <div className="w-5 h-5 rounded-full border-2 border-black" style={{ backgroundColor: p.color }} />
                    <div className="flex flex-col">
                      <span className="text-sm font-black uppercase tracking-tight flex items-center gap-2">
                        {p.nickname}
                        {p.id === room.hostId && <Crown className="w-4 h-4 fill-primary text-black" />}
                      </span>
                      <span className="text-[8px] font-bold opacity-40 uppercase">{p.id === room.hostId ? 'Host Warrior' : 'Challenger'}</span>
                    </div>
                  </div>
                ))}
                {Array.from({ length: room.maxPlayers - allPlayers.length }).map((_, i) => (
                  <div key={i} className="flex items-center justify-center p-4 border-2 border-dashed border-black/10 rounded-2xl opacity-30">
                    <User className="w-4 h-4 mr-2" />
                    <span className="text-[10px] font-black uppercase">Open Slot</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isHost ? (
            <div className="bg-primary/10 border-2 border-primary/30 p-4 rounded-2xl flex items-center justify-center gap-4">
              <Play className="w-5 h-5 text-primary" />
              <div className="text-left">
                <p className="text-xs font-black uppercase text-black">You are the Arena Master</p>
                <p className="text-[10px] font-bold opacity-50 uppercase">Waiting for contenders to ready up...</p>
              </div>
            </div>
          ) : (
            <div className="bg-muted p-4 rounded-2xl flex items-center justify-center gap-4 animate-pulse">
              <Loader2 className="w-5 h-5 animate-spin" />
              <div className="text-left">
                <p className="text-xs font-black uppercase text-black">Waiting for Host</p>
                <p className="text-[10px] font-bold opacity-50 uppercase">Prepare your spells, match starts soon...</p>
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex gap-4 p-8 border-t-4 border-black">
          <Button 
            variant="outline"
            onClick={onLeave}
            className="flex-1 h-14 font-black cartoon-border text-lg uppercase italic border-2"
          >
            Leave Lobby
          </Button>
          
          {isHost && (
            <div className="flex-1 relative">
              <Button 
                onClick={onStart}
                disabled={!canStart}
                className="w-full h-14 bg-primary text-black font-black cartoon-border cartoon-shadow text-xl uppercase italic hover:scale-105 active:scale-95 transition-transform"
              >
                Start Match
              </Button>
              {startWarning && (
                <div className="absolute -top-10 left-0 right-0 text-center animate-bounce">
                  <span className="bg-black text-white text-[8px] font-black px-2 py-1 rounded uppercase tracking-tighter">
                    {startWarning}
                  </span>
                </div>
              )}
            </div>
          )}
        </CardFooter>
      </Card>

      <style jsx>{`
        .pattern-dots {
          background-image: radial-gradient(#B3E5FC 2px, transparent 2px);
          background-size: 30px 30px;
        }
      `}</style>
    </div>
  );
};
