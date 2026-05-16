"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Sparkles, Sword, Loader2, Gamepad2 } from 'lucide-react';
import { generateNickname } from '@/ai/flows/generate-nickname-flow';

interface LobbyProps {
  onJoin: (nickname: string) => void;
}

export const Lobby: React.FC<LobbyProps> = ({ onJoin }) => {
  const [nickname, setNickname] = useState('');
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
      onJoin(nickname.trim());
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#E1F5FE] pattern-dots">
      <Card className="w-full max-w-md cartoon-border cartoon-shadow bg-white animate-in zoom-in-95 duration-500">
        <CardHeader className="text-center pt-8">
          <div className="flex justify-center mb-6">
            <div className="p-6 rounded-3xl bg-primary cartoon-border rotate-3 hover:-rotate-3 transition-transform duration-300">
              <Gamepad2 className="w-16 h-16 text-black" />
            </div>
          </div>
          <CardTitle className="text-5xl font-black tracking-tighter text-black uppercase italic">ARCANE ARENA</CardTitle>
          <CardDescription className="text-muted-foreground mt-2 font-bold uppercase tracking-widest text-xs">
            Join the fun and battle your friends!
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-8 px-8">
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

          <div className="bg-secondary/10 p-5 rounded-3xl border-4 border-dashed border-secondary/30">
            <h4 className="text-sm font-black uppercase tracking-widest text-secondary mb-4 flex items-center gap-2">
              <Sword className="w-4 h-4" /> BATTLE GUIDE
            </h4>
            <ul className="text-sm font-bold text-black/80 space-y-3">
              <li className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-secondary border-2 border-black" />
                <span><strong className="text-secondary">Right-Click:</strong> Dash to point</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-secondary border-2 border-black" />
                <span><strong className="text-secondary">Left-Click:</strong> Throw magic stars</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-secondary border-2 border-black" />
                <span><strong className="text-secondary">R:</strong> Refill magic ammo</span>
              </li>
            </ul>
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