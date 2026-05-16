"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Sparkles, Sword, Loader2 } from 'lucide-react';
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
    <div className="min-h-screen flex items-center justify-center p-6 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-card to-background">
      <Card className="w-full max-w-md border-primary/20 neon-border bg-card/80 backdrop-blur-lg">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-primary/10 border border-primary/20">
              <Sword className="w-10 h-10 text-primary animate-pulse" />
            </div>
          </div>
          <CardTitle className="text-4xl font-black tracking-tighter text-primary">ARCANE ARENA</CardTitle>
          <CardDescription className="text-muted-foreground mt-2">
            The circular battleground awaits your arrival.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground/70 uppercase tracking-widest ml-1">Warrior Nickname</label>
            <div className="flex gap-2">
              <Input 
                placeholder="Enter your name..." 
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="bg-background/50 border-border focus:ring-primary text-lg h-12"
              />
              <Button 
                variant="outline" 
                size="icon" 
                className="h-12 w-12 border-primary/30 hover:bg-primary/10"
                onClick={handleGenerateNickname}
                disabled={isGenerating}
              >
                {isGenerating ? <Loader2 className="animate-spin" /> : <Sparkles className="text-primary w-5 h-5" />}
              </Button>
            </div>
          </div>

          <div className="bg-primary/5 p-4 rounded-lg border border-primary/10">
            <h4 className="text-xs font-bold uppercase tracking-widest text-primary mb-2">How to Play</h4>
            <ul className="text-sm text-foreground/80 space-y-2">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                <span><strong className="text-primary">Right-Click:</strong> Dash to point (inside the ring)</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                <span><strong className="text-primary">Left-Click:</strong> Fire magical arrow</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                <span><strong className="text-primary">R:</strong> Manual reload</span>
              </li>
            </ul>
          </div>
        </CardContent>
        <CardFooter>
          <Button 
            className="w-full h-14 text-xl font-bold bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_20px_hsl(var(--primary)/0.4)] transition-all hover:scale-[1.02]"
            onClick={handleJoin}
            disabled={!nickname.trim() || isGenerating}
          >
            ENTER THE ARENA
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};
