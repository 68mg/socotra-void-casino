import { describe, it, expect } from 'vitest';
import { newRoomState, playRound } from '../../src/services/multiplayer';
import { moderate } from '../../src/services/actions';

const host = { id: 'h', name: 'Host', score: 0, credits: 1000 };
describe('multiplayer synchronisation logic', () => {
  it('dice duel awards rounds and ends at 3', () => {
    let s = newRoomState('Test', 'dice-duel', false, 4, host);
    s = { ...s, status: 'playing', players: [...s.players, { id: 'b', name: 'B', score: 0, credits: 1000 }] };
    for (let i = 0; i < 3; i++) s = playRound(s, { dice: [[6, 6], [1, 1]] });
    expect(s.status).toBe('finished');
    expect(s.winner).toBe('Host');
    expect(s.round).toBe(3);
  });
  it('ties give both players the round', () => {
    let s = newRoomState('T', 'high-card', false, 2, host);
    s = { ...s, status: 'playing', players: [...s.players, { id: 'b', name: 'B', score: 0, credits: 1000 }] };
    s = playRound(s, { cards: [{ rank: 12, suit: 0 }, { rank: 12, suit: 1 }] });
    expect(s.players.map((p) => p.score)).toEqual([1, 1]);
  });
  it('race night scores credits at published odds and ends after 5 races', () => {
    let s = newRoomState('R', 'race-night', false, 2, { ...host, pick: 0 });
    s = { ...s, status: 'playing', players: [{ ...s.players[0], pick: 0 }, { id: 'b', name: 'B', score: 0, credits: 1000, pick: 1 }] };
    for (let i = 0; i < 5; i++) s = playRound(s, { raceWinner: 0 });
    expect(s.status).toBe('finished');
    expect(s.players[0].credits).toBeGreaterThan(1000);
    expect(s.players[1].credits).toBe(500);
  });
  it('room codes and names are sanitised', () => {
    const s = newRoomState('<b>fuck</b> room', 'dice-duel', true, 99, host);
    expect(s.code).toMatch(/^[A-Z0-9]{6}$/);
    expect(s.maxPlayers).toBe(8);
    expect(s.name).not.toContain('fuck');
  });
  it('chat moderation masks banned words and strips control characters', () => {
    expect(moderate('hello\u0000 FUCK')).toBe('hello ****');
    expect(moderate('a'.repeat(500)).length).toBe(240);
  });
});
