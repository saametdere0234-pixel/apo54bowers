
"use client";

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Gamepad2, Check, Users, Plus, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { db } from '@/lib/firebase';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  query, 
  orderBy,
  doc,
  getDocs
} from 'firebase/firestore';
import { RoomData } from '@/lib/game-types';

interface LobbyProps {
  onJoin: (room: RoomData, nickname: string, color: string) => void;
}

const COLORS = [
  { name: 'red', hex: '#FF0000' },
  { name: 'orange', hex: '#FF9800' },
  { name: 'pink', hex: '#E91E63' },
  { name: 'purple', hex: '#9C27B0' },
  { name: 'blue', hex: '#2196F3' },
  { name: 'green', hex: '#4CAF50' },
  { name: 'gray', hex: '#808080' },
];

export const Lobby: React.FC<LobbyProps> = ({ onJoin }) => {
  const [nickname, setNickname] = useState('');
  const [selectedColor, setSelectedColor] = useState(COLORS[4].hex);
  const [step, setStep] = useState<'profile' | 'rooms'>('profile');
  const [rooms, setRooms] = useState<RoomData[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoadingRooms, setIsLoadingRooms] = useState(true);

  useEffect(() => {
    const roomsRef = collection(db, 'rooms');
    const q = query(roomsRef, orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const roomList: RoomData[] = [];
      for (const roomDoc of snapshot.docs) {
        const data = roomDoc.data();
        // Count active players in subcollection
        const playersRef = collection(db, 'rooms', roomDoc.id, 'players');
        const playersSnap = await getDocs(playersRef);
        
        roomList.push({
          id: roomDoc.id,
          name: data.name,
          maxPlayers: data.maxPlayers,
          status: data.status,
          playerCount: playersSnap.size
        });
      }
      setRooms(roomList);
      setIsLoadingRooms(false);
    });

    return () => unsubscribe();
  }, []);

  const handleNext = () => {
    if (nickname.trim()) {
      setStep('rooms');
    }
  };

  const handleCreateRoom = async () => {
    setIsCreating(true);
    const roomName = `${nickname}'s Arena`;
    try {
      const docRef = await addDoc(collection(db, 'rooms'), {
        name: roomName,
        maxPlayers: 4,
        status: 'waiting',
        createdAt: Date.now()
      });
      const newRoom: RoomData = {
        id: docRef.id,
        name: roomName,
        maxPlayers: 4,
        status: 'waiting',
        playerCount: 0
      };
      onJoin(newRoom, nickname, selectedColor);
    } catch (e) {
      console.error("Error creating room", e);
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinRoom = (room: RoomData) => {
    if (room.playerCount < room.maxPlayers) {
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
          <CardTitle className="text-5xl font-black tracking-tighter text-black uppercase italic">APO54BOWERS</CardTitle>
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
                <div className="text-right text-[10px] font-black text-black/40 uppercase tracking-tighter">
                  {nickname.length} / 12
                </div>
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
                        selectedColor === color.hex ? "scale-110 shadow-lg" : "scale-100"
                      )}
                      style={{ backgroundColor: color.hex }}
                    >
                      {selectedColor === color.hex && (
                        <Check className="w-4 h-4 text-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <Button 
                onClick={handleCreateRoom}
                disabled={isCreating}
                className="w-full h-12 bg-accent text-accent-foreground font-black cartoon-border cartoon-shadow hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2"
              >
                {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                CREATE NEW ARENA
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-black/10" /></div>
                <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 font-black text-black/40">Active Rooms</span></div>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                {isLoadingRooms ? (
                  <div className="text-center py-4 flex flex-col items-center gap-2 opacity-40">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span className="text-[10px] font-bold uppercase">Searching for arenas...</span>
                  </div>
                ) : rooms.length === 0 ? (
                  <div className="text-center py-4 opacity-40 italic text-xs font-bold uppercase">No arenas found. Create one!</div>
                ) : (
                  rooms.map((room) => (
                    <button
                      key={room.id}
                      onClick={() => handleJoinRoom(room)}
                      className="w-full p-4 bg-muted/20 hover:bg-muted/40 cartoon-border rounded-2xl flex justify-between items-center group transition-all"
                    >
                      <div className="text-left">
                        <div className="text-sm font-black uppercase text-black">{room.name}</div>
                        <div className="text-[9px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                          <Users className="w-3 h-3" /> {room.playerCount} / {room.maxPlayers} WARRIORS
                        </div>
                      </div>
                      <div className="bg-primary px-3 py-1 rounded-full text-[10px] font-black cartoon-border group-hover:bg-primary-foreground group-hover:text-primary transition-colors">
                        JOIN
                      </div>
                    </button>
                  ))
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
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #000;
          border-radius: 4px;
        }
      `}</style>
    </div>
  );
};
