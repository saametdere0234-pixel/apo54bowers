"use client";

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Gamepad2, Check, Users, Plus, Loader2, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDatabase, useDbList, useUser } from '@/firebase';
import { ref, push, set, remove } from 'firebase/database';
import { RoomData } from '@/lib/game-types';

interface LobbyProps {
  onJoin: (room: RoomData, nickname: string, color: string) => void;
  initialStep?: 'profile' | 'rooms';
}

const COLORS = [
  { name: 'red', hex: '#FF5252' }, 
  { name: 'orange', hex: '#FF9800' },
  { name: 'brown', hex: '#795548' },
  { name: 'purple', hex: '#9C27B0' },
  { name: 'blue', hex: '#64B5F6' },
  { name: 'green', hex: '#4CAF50' },
  { name: 'gray', hex: '#808080' },
];

export const Lobby: React.FC<LobbyProps> = ({ onJoin, initialStep = 'profile' }) => {
  const db = useDatabase();
  const { user } = useUser();
  const [nickname, setNickname] = useState('');
  const [selectedColor, setSelectedColor] = useState(COLORS[4].hex);
  const [step, setStep] = useState<'profile' | 'rooms'>('profile');
  const [isCreating, setIsCreating] = useState(false);
  
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [isTeamMode, setIsTeamMode] = useState(false);

  const { data: rooms, loading: isLoadingRooms } = useDbList<RoomData>('rooms');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedName = localStorage.getItem('arcane_arena_nickname');
      const savedColor = localStorage.getItem('arcane_arena_color');
      if (savedName) {
        setNickname(savedName);
        if (savedColor) setSelectedColor(savedColor);
      }
    }
    // Always start at profile on session initialization, but allow override for navigation
    setStep(initialStep);
  }, [initialStep]);

  useEffect(() => {
    if (rooms && rooms.length > 0) {
      const now = Date.now();
      rooms.forEach(room => {
        const age = now - (room.createdAt || 0);
        if (room.id && age > 10000 && room.playerCount <= 0) {
          remove(ref(db, `rooms/${room.id}`));
        }
      });
    }
  }, [rooms, db]);

  const handleNext = () => {
    if (nickname.trim()) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('arcane_arena_nickname', nickname.trim());
        localStorage.setItem('arcane_arena_color', selectedColor);
      }
      setStep('rooms');
    }
  };

  const handleCreateRoom = async () => {
    if (!user) return;
    setIsCreating(true);
    const roomsRef = ref(db, 'rooms');
    const newRoomRef = push(roomsRef);
    
    const roomData = {
      name: `${nickname}'s Arena`,
      maxPlayers: isTeamMode ? 4 : maxPlayers,
      status: 'waiting',
      createdAt: Date.now(),
      playerCount: 0,
      isTeamMode: isTeamMode,
      hostId: user.uid
    };

    set(newRoomRef, roomData)
      .then(() => {
        onJoin({ ...roomData, id: newRoomRef.key! } as RoomData, nickname, selectedColor);
      })
      .catch((err) => {
        console.error("Create room failed:", err);
        setIsCreating(false);
      });
  };

  const handleJoinRoom = (room: RoomData) => {
    const isFull = (room.playerCount || 0) >= room.maxPlayers;
    const isPlaying = room.status !== 'waiting';
    if (!isFull && !isPlaying) {
      onJoin(room, nickname, selectedColor);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#E1F5FE] pattern-dots overflow-y-auto">
      <Card className="w-full max-w-md cartoon-border cartoon-shadow bg-white animate-in zoom-in-95 duration-500 my-8">
        <CardHeader className="text-center pt-8 pb-4">
          <div className="flex justify-center mb-4">
            <div 
              className="p-5 rounded-3xl cartoon-border rotate-3 hover:-rotate-3 transition-all duration-300"
              style={{ backgroundColor: selectedColor }}
            >
              <Gamepad2 className="w-12 h-12 text-white" />
            </div>
          </div>
          <CardTitle className="text-5xl font-black tracking-tighter text-black uppercase italic">apo54 bow</CardTitle>
          <CardDescription className="text-muted-foreground mt-1 font-bold uppercase tracking-widest text-[10px]">
            {step === 'profile' ? "Setup your warrior" : "Join the arena"}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6 px-8">
          {step === 'profile' ? (
            <>
              <div className="space-y-3">
                <label className="text-xs font-black text-black uppercase tracking-widest ml-1">Warrior Nickname</label>
                <Input 
                  placeholder="Type your name..." 
                  value={nickname}
                  maxLength={12}
                  onChange={(e) => setNickname(e.target.value)}
                  className="cartoon-border h-12 text-lg font-bold bg-muted/30 rounded-2xl"
                />
              </div>

              <div className="space-y-3">
                <label className="text-xs font-black text-black uppercase tracking-widest ml-1">Core Color</label>
                <div className="flex flex-wrap gap-2 justify-between">
                  {COLORS.map((color) => (
                    <button
                      key={color.name}
                      onClick={() => setSelectedColor(color.hex)}
                      className={cn(
                        "w-9 h-9 rounded-full cartoon-border transition-transform hover:scale-110 active:scale-95 flex items-center justify-center",
                        selectedColor === color.hex ? "scale-110 shadow-lg border-black" : "scale-100"
                      )}
                      style={{ backgroundColor: color.hex }}
                    >
                      {selectedColor === color.hex && <Check className="w-4 h-4 text-white" />}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="hud-bubble p-4 space-y-4 cartoon-shadow">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-xs font-black uppercase tracking-widest">2v2 Team Mode</Label>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Red vs Blue Battle</p>
                  </div>
                  <Switch 
                    checked={isTeamMode}
                    onCheckedChange={setIsTeamMode}
                  />
                </div>

                <div className={cn("space-y-3", isTeamMode && "opacity-50 pointer-events-none")}>
                  <div className="flex justify-between items-center">
                    <Label className="text-xs font-black uppercase tracking-widest">Max Players</Label>
                    <span className="text-sm font-black">{isTeamMode ? 4 : maxPlayers}</span>
                  </div>
                  <Slider 
                    value={[maxPlayers]}
                    min={2}
                    max={4}
                    step={1}
                    onValueChange={([val]) => setMaxPlayers(val)}
                    disabled={isTeamMode}
                  />
                </div>

                <Button 
                  onClick={handleCreateRoom}
                  disabled={isCreating}
                  className="w-full h-12 bg-accent text-accent-foreground font-black cartoon-border cartoon-shadow hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2"
                >
                  {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  CREATE NEW ARENA
                </Button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-black/10" /></div>
                <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 font-black text-black/40">Active Rooms</span></div>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                {isLoadingRooms ? (
                  <div className="text-center py-4 flex flex-col items-center gap-2 opacity-40">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                ) : !rooms || rooms.length === 0 ? (
                  <div className="text-center py-4 opacity-40 italic text-xs font-bold uppercase">No arenas found.</div>
                ) : (
                  rooms.map((room) => {
                    const isFull = (room.playerCount || 0) >= room.maxPlayers;
                    const isPlaying = room.status !== 'waiting';
                    const canJoin = !isFull && !isPlaying;

                    return (
                      <button
                        key={room.id}
                        disabled={!canJoin}
                        onClick={() => handleJoinRoom(room)}
                        className={cn(
                          "w-full p-4 cartoon-border rounded-2xl flex justify-between items-center group transition-all",
                          canJoin ? "bg-muted/20 hover:bg-muted/40" : "bg-black/5 opacity-50 grayscale cursor-not-allowed"
                        )}
                      >
                        <div className="text-left">
                          <div className="text-sm font-black uppercase text-black flex items-center gap-2">
                            {room.name}
                            {isPlaying && <span className="bg-destructive text-white text-[7px] px-1 rounded animate-pulse uppercase">Playing</span>}
                          </div>
                          <div className="flex items-center gap-2">
                             <div className="text-[9px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                              <Users className="w-3 h-3" /> {room.playerCount || 0} / {room.maxPlayers}
                            </div>
                            {room.isTeamMode && (
                              <div className="bg-blue-500/10 text-blue-600 text-[8px] font-black px-1.5 py-0.5 rounded border border-blue-500/20 uppercase">2v2</div>
                            )}
                          </div>
                        </div>
                        <div className={cn(
                          "px-3 py-1 rounded-full text-[10px] font-black cartoon-border transition-colors",
                          canJoin ? "bg-primary group-hover:bg-primary-foreground group-hover:text-primary" : "bg-muted text-muted-foreground"
                        )}>
                          {isPlaying ? 'PLAYING' : isFull ? 'FULL' : 'JOIN'}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="pb-10 px-8">
          {step === 'profile' ? (
            <Button 
              className="w-full h-14 text-xl font-black bg-primary text-black hover:bg-primary/90 cartoon-border cartoon-shadow transition-all hover:scale-105 active:scale-95 uppercase italic"
              onClick={handleNext}
              disabled={!nickname.trim()}
            >
              CONTINUE
            </Button>
          ) : (
            <Button 
              variant="outline"
              className="w-full h-12 text-sm font-black border-2 cartoon-border uppercase"
              onClick={() => setStep('profile')}
            >
              BACK TO PROFILE
            </Button>
          )}
        </CardFooter>
      </Card>
      
      <style jsx>{`
        .pattern-dots {
          background-image: radial-gradient(#B3E5FC 2px, transparent 2px);
          background-size: 30px 30px;
        }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #000; border-radius: 4px; }
      `}</style>
    </div>
  );
};
