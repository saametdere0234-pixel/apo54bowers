# **App Name**: Arcane Arena

## Core Features:

- Player Lobby & Nickname Entry: Players can enter a unique nickname and join a game lobby before entering the arena.
- AI Nickname Generator: Provides a tool for players to automatically generate a unique, thematically appropriate nickname if they don't wish to create their own.
- Arena & Player UI Rendering: Display the top-down circular arena (15m diameter), player sprites, health bars, and the player's 3m movement dash ring indicator.
- Dash Movement System: Implement player movement by right-clicking within the personal 3m dash ring, triggering a smooth, animated dash to the target point.
- Combat & Health Mechanics: Allow players to perform a basic arrow attack (left-click) that deals 1 damage within an 8m range, and manage each player's 10 HP health pool.
- Ammo & Reload System: Track ammo (3/3 capacity), enforce a 0.5-second cooldown between shots, and handle automatic or manual (R key) 1.5-second reloading.
- Multiplayer Game State Synchronization: Real-time synchronization of player positions, dash actions, health status, projectile movements, and other game events between all connected players.

## Style Guidelines:

- Primary color: Energetic magenta-violet (#FBA1FF) for dynamic elements, highlighting, and player focus, providing a sense of activity and modernity.
- Background color: Deep charcoal with a subtle violet tint (#282029), ensuring high contrast for foreground elements and an immersive, dark mode game environment.
- Accent color: Striking deep blue-violet (#2C1AF2) to provide a cool, contrasting highlight for interactive UI components, buttons, and crucial information.
- Headline and body font: 'Space Grotesk' (sans-serif) for its techy, geometric appearance that aligns with the game's precise mechanics and futuristic aesthetic.
- Use minimalist and sharp vector-based icons for UI elements such as health points, ammo counts, and game controls, maintaining a clean and focused aesthetic.
- Centralized circular arena display with clean, non-intrusive HUD overlays for player health, ammo, and score. Emphasis on clear spatial relations in a top-down view.
- Smooth and deliberate movement animations for dashing, projectile travel, and reload sequences, providing clear visual feedback without disrupting fast-paced gameplay.