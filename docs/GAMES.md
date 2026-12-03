# Game math

Every number below is also shown in-game under **Rules & odds**, generated from the same code.
RTP = return to player (expected Gold returned per 1 Gold staked).

| # | Game | Type | RTP |
|---|---|---|---|
| 1–2, 4–5, 8 | Void Rush, Diamond Fortune, Emerald Empire, Creeper Cash, Lucky Villager | 3-reel slot, “classic” model | 95.52% (exact) |
| 3, 6, 7 | Nether Riches, Ender Dragon’s Treasure, Ancient Debris | 3-reel slot, “volatile” model | 96.67% (exact) |
| 9 | European Roulette | 37 pockets | 97.30% |
| 10 | American Roulette | 38 pockets | 94.74% |
| 11 | Blackjack | 6 decks, S17, BJ 3:2, double, no split | ≈99.3% (basic strategy) |
| 12 | Texas Hold’em | Heads-up vs house, ante + 2× call | ≈97–98% |
| 13 | Three Card Poker | Ante/Play, dealer Q-high, ante bonus | ≈96.6% |
| 14 | Baccarat | 8 decks; Banker 0.95:1, Tie 8:1 | 98.94% / 98.76% / 85.64% |
| 15 | Video Poker | 9/6 Jacks or Better | 99.54% (optimal) |
| 16 | Higher or Lower | 98% ÷ chance per step | 98% |
| 17–18 | Gold Mines / TNT Mines | 97% × Π (n−i)/(n−m−i) | 97% |
| 19 | Elytra Crash | P(crash ≥ x) = 0.97/x | 97% |
| 20 | Gold Plinko | 12 rows binomial | 93.9% / 93.7% / 94.1% |
| 21 | Diamond Tower | 0.97 ÷ p^floors | 97% |
| 22 | Lucky Dice | 98 ÷ chance% | 98% |
| 23 | Double Dice | Under/Over 7 2.3x; 7 or doubles 5.8x | 95.8% / 96.7% |
| 24 | Coin Flip | 1.96x | 98% |
| 25 | Lucky Wheel | 54 segments, pay ≈ 0.96 × 54/count | ≈95.9–96% |
| 26 | Gold Wheel | 20 segments | 95% |
| 27 | Keno | 10 of 40 drawn; formula pay table | 91.8–93.9% |
| 28 | Bingo | 75-ball, 40 calls, pays by lines | ≈95.6% (simulated) |
| 29 | Gold Scratch Cards | Prize table | 94% |
| 30 | Treasure Chests | Prize table | 94.5% |
| 31–34 | Pig / Horse / Minecart / Boat Racing | pay = 0.95 ÷ win chance | ≤95% |
| 35 | Mob Battles | power-weighted, pay = 0.95 ÷ chance | ≤95% |
| 36 | Rock Paper Scissors | win 1.88x, tie push | 96% |
| 37 | Fishing Fortune | Prize table | 94% |
| 38 | Villager’s Mystery | Prize table | 96% |
| 39 | Block Drop | 82% survive, 0.97 ÷ 0.82ⁿ | 97% |
| 40 | Ender Pearl Drop | P(win) = 0.97 ÷ target | 97% |

All values are verified by `tests/unit/games.test.ts`.
