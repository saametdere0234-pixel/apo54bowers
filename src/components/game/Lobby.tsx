"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Gamepad2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LobbyProps {
  onJoin: (nickname: string, color: string) => void;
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
  const [selectedColor, setSelectedColor] = useState(COLORS[4].hex); // Default to blue

  const handleJoin = () => {
    if (nickname.trim()) {
      onJoin(nickname.trim(), selectedColor);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#E1F5FE] pattern-dots">
      <Card className="w-full max-w-md cartoon-border cartoon-shadow bg-white animate-in zoom-in-95 duration-500">
        <CardHeader className="text-center pt-8">
          <div className="flex justify-center mb-6">
            <div 
              className="p-6 rounded-3xl cartoon-border rotate-3 hover:-rotate-3 transition-all duration-300"
              style={{ backgroundColor: selectedColor }}
            >
              <Gamepad2 className="w-16 h-16 text-white" />
            </div>
          </div>
          <CardTitle className="text-5xl font-black tracking-tighter text-black uppercase italic">APO54BOWERS</CardTitle>
          <CardDescription className="text-muted-foreground mt-2 font-bold uppercase tracking-widest text-xs">
            Enter the arena and battle!
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 px-8">
          <div className="space-y-3">
            <label className="text-sm font-black text-black uppercase tracking-widest ml-1">Warrior Nickname</label>
            <Input 
              placeholder="Type your name..." 
              value={nickname}
              maxLength={12}
              onChange={(e) => setNickname(e.target.value)}
              className="cartoon-border h-14 text-xl font-bold bg-muted/50 rounded-2xl"
            />
            <div className="text-right text-[10px] font-black text-black/40 uppercase tracking-tighter">
              {nickname.length} / 12
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-black text-black uppercase tracking-widest ml-1">Core Color</label>
            <div className="flex flex-wrap gap-2 justify-between">
              {COLORS.map((color) => (
                <button
                  key={color.name}
                  onClick={() => setSelectedColor(color.hex)}
                  className={cn(
                    "w-10 h-10 rounded-full cartoon-border transition-transform hover:scale-110 active:scale-95 flex items-center justify-center",
                    selectedColor === color.hex ? "scale-110 shadow-lg" : "scale-100"
                  )}
                  style={{ backgroundColor: color.hex }}
                >
                  {selectedColor === color.hex && (
                    <Check className="w-5 h-5 text-white" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
        <CardFooter className="pb-10 px-8">
          <Button 
            className="w-full h-16 text-2xl font-black bg-primary text-black hover:bg-primary/90 cartoon-border cartoon-shadow transition-all hover:scale-105 active:scale-95 uppercase italic"
            onClick={handleJoin}
            disabled={!nickname.trim()}
          >
            LET'S PLAY!
          </Button>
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
