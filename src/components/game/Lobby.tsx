"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Sparkles, Loader2, Gamepad2, Check } from 'lucide-react';
import { generateNickname } from '@/ai/flows/generate-nickname-flow';
import { cn } from '@/lib/utils';

interface LobbyProps {
  onJoin: (nickname: string, color: string) => void;
}

const COLORS = [
  { name: 'red', hex: '#FF5252' },
  { name: 'orange', hex: '#FF9800' },
  { name: 'pink', hex: '#E91E63' },
  { name: 'purple', hex: '#9C27B0' },
  { name: 'blue', hex: '#2196F3' },
  { name: 'green', hex: '#4CAF50' },
  { name: 'white', hex: '#FFFFFF' },
];

export const Lobby: React.FC<LobbyProps> = ({ onJoin }) => {
  const [nickname, setNickname] = useState('');
  const [selectedColor, setSelectedColor] = useState(COLORS[4].hex); // Default to blue
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerateNickname = async () => {
    setIsGenerating(true);
    try {
      const result = await generateNickname({});
      setNickname(result.nickname);
    } catch (error) {
      console.error('Failed to generate nickname', error);
    } finally {
      setIsGenerating(false);
    }
  };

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
              <Gamepad2 className={cn("w-16 h-16", selectedColor === '#FFFFFF' ? 'text-black' : 'text-white')} />
            </div>
          </div>
          <CardTitle className="text-5xl font-black tracking-tighter text-black uppercase italic">ARCANE ARENA</CardTitle>
          <CardDescription className="text-muted-foreground mt-2 font-bold uppercase tracking-widest text-xs">
            Enter the arena and battle!
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 px-8">
          <div className="space-y-3">
            <label className="text-sm font-black text-black uppercase tracking-widest ml-1">Warrior Nickname</label>
            <div className="flex gap-3">
              <Input 
                placeholder="Type your name..." 
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="cartoon-border h-14 text-xl font-bold bg-muted/50 rounded-2xl"
              />
              <Button 
                variant="outline" 
                size="icon" 
                className="h-14 w-14 cartoon-border hover:bg-primary transition-colors rounded-2xl"
                onClick={handleGenerateNickname}
                disabled={isGenerating}
              >
                {isGenerating ? <Loader2 className="animate-spin" /> : <Sparkles className="text-black w-6 h-6" />}
              </Button>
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
                    <Check className={cn("w-5 h-5", color.hex === '#FFFFFF' ? 'text-black' : 'text-white')} />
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
            disabled={!nickname.trim() || isGenerating}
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
