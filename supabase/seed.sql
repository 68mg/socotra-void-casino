-- Seed the 40 games (ids must match src/games/catalog.ts) and achievements.
insert into public.games (id, name, category) values
 ('gold-rush-slots','Void Rush Slots','slots'),('diamond-fortune','Diamond Fortune','slots'),('nether-riches','Nether Riches','slots'),
 ('emerald-empire','Emerald Empire','slots'),('creeper-cash','Creeper Cash','slots'),('ender-dragon','Ender Dragon''s Treasure','slots'),
 ('ancient-debris','Ancient Debris','slots'),('lucky-villager','Lucky Villager','slots'),
 ('european-roulette','European Roulette','table'),('american-roulette','American Roulette','table'),('blackjack','Blackjack','table'),
 ('texas-holdem','Texas Hold''em','table'),('three-card-poker','Three Card Poker','table'),('baccarat','Baccarat','table'),
 ('video-poker','Video Poker','table'),('higher-or-lower','Higher or Lower','table'),
 ('gold-mines','Gold Mines','arcade'),('tnt-mines','TNT Mines','arcade'),('elytra-crash','Elytra Crash','arcade'),('gold-plinko','Void Plinko','arcade'),
 ('diamond-tower','Diamond Tower','arcade'),('lucky-dice','Lucky Dice','arcade'),('double-dice','Double Dice','arcade'),('coin-flip','Coin Flip','arcade'),
 ('lucky-wheel','Lucky Wheel','arcade'),('gold-wheel','Void Wheel','arcade'),('keno','Keno','arcade'),('bingo','Bingo','arcade'),
 ('scratch-cards','Void Scratch Cards','arcade'),('treasure-chests','Treasure Chests','arcade'),
 ('pig-racing','Pig Racing','racing'),('horse-racing','Horse Racing','racing'),('minecart-racing','Minecart Racing','racing'),('boat-racing','Boat Racing','racing'),
 ('mob-battles','Mob Battles','racing'),('rock-paper-scissors','Rock Paper Scissors','racing'),('fishing-fortune','Fishing Fortune','racing'),
 ('villagers-mystery','Villager''s Mystery','racing'),('block-drop','Block Drop','racing'),('ender-pearl-drop','Ender Pearl Drop','racing')
on conflict (id) do nothing;

insert into public.achievements (id, name, description, points) values
 ('first-round','Punch a Tree','Play your first round.',50),('rounds-50','Getting Wood','Play 50 rounds.',100),
 ('rounds-250','Mine Diamonds','Play 250 rounds.',250),('rounds-1000','Ender Regular','Play 1,000 rounds.',500),
 ('explorer-5','Explorer','Try 5 different games.',100),('explorer-20','Adventuring Time','Try 20 different games.',300),
 ('explorer-40','Completionist','Play all 40 games.',1000)
on conflict (id) do nothing;

-- Make yourself Owner after signing up (run once in the SQL editor, replacing the email):
-- insert into public.staff_roles (user_id, role) select id, 'Owner' from auth.users where email = 'you@example.com';
