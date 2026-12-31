import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import express from 'express';
import { Server } from 'socket.io';
import { io as ClientIO } from 'socket.io-client';
import { RoomManager } from '../src/server/rooms.js';
import { setupSocketHandlers } from '../src/server/socketHandlers.js';
import { validateChatMessage } from '../src/server/validation.js';
import { PHASES } from '../src/game/engine.js';

test('Max 10 Players, Settings Preservation & Always-On Room Chat', async (t) => {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: '*' } });
  const roomManager = new RoomManager();
  const handlers = setupSocketHandlers(io, roomManager);

  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const SERVER_URL = `http://127.0.0.1:${port}`;

  function createClient() {
    return new Promise((resolve) => {
      const socket = ClientIO(SERVER_URL, { reconnection: false, forceNew: true });
      socket.on('connect', () => resolve(socket));
    });
  }

  await t.test('1. validateChatMessage trims, preserves punctuation, caps at 200 chars, rejects empty', () => {
    assert.strictEqual(validateChatMessage('').valid, false);
    assert.strictEqual(validateChatMessage('   ').valid, false);
    assert.strictEqual(validateChatMessage(null).valid, false);

    const ok = validateChatMessage("  I didn't do it! & that's true  ");
    assert.strictEqual(ok.valid, true);
    assert.strictEqual(ok.text, "I didn't do it! & that's true");

    const long = validateChatMessage('x'.repeat(350));
    assert.strictEqual(long.valid, true);
    assert.strictEqual(long.text.length, 200);
  });

  await t.test('2. 10-player room capacity, 11th player rejected, and updateSettings preserves maxPlayers', async () => {
    const sockets = [];
    const playerIds = [];
    let roomCode;

    const hostSocket = await createClient();
    sockets.push(hostSocket);

    await new Promise((r) => hostSocket.emit('room:create', {
      nickname: 'Host10',
      settings: { maxPlayers: 10, undercoverCount: 3, category: 'Food' }
    }, (res) => {
      assert.strictEqual(res.success, true);
      roomCode = res.roomCode;
      playerIds.push(res.playerId);
      r();
    }));

    // Host updates only category -> maxPlayers MUST remain 10!
    await new Promise((r) => hostSocket.emit('room:update_settings', {
      roomCode,
      playerId: playerIds[0],
      settings: { category: 'Movies' }
    }, (res) => {
      assert.strictEqual(res.success, true);
      r();
    }));
    assert.strictEqual(roomManager.getRoom(roomCode).settings.maxPlayers, 10);
    assert.strictEqual(roomManager.getRoom(roomCode).settings.category, 'Movies');
    assert.strictEqual(roomManager.getRoom(roomCode).settings.undercoverCount, 3);

    // Players 2..10 join
    for (let i = 2; i <= 10; i++) {
      const s = await createClient();
      sockets.push(s);
      await new Promise((r) => s.emit('room:join', { roomCode, nickname: `P${i}` }, (res) => {
        assert.strictEqual(res.success, true, `Player ${i} should join 10-player room`);
        playerIds.push(res.playerId);
        r();
      }));
      s.emit('room:toggle_ready', { roomCode, playerId: playerIds[i - 1] });
    }

    const room = roomManager.getRoom(roomCode);
    assert.strictEqual(room.players.length, 10);

    // 11th player rejected
    const s11 = await createClient();
    const join11 = await new Promise((r) => s11.emit('room:join', { roomCode, nickname: 'P11' }, r));
    assert.strictEqual(join11.success, false);
    assert.strictEqual(join11.error, 'Room is full (max 10 players).');
    s11.close();

    // Start game with 10 players & 3 undercovers
    await new Promise((r) => setTimeout(r, 100));
    const startRes = await new Promise((r) => hostSocket.emit('game:start', { roomCode, hostId: playerIds[0] }, r));
    assert.strictEqual(startRes.success, true);
    assert.strictEqual(room.engine.players.length, 10);
    assert.strictEqual(room.engine.players.filter(p => p.role === 'undercover').length, 3);
    assert.strictEqual(room.engine.players.filter(p => p.role === 'civilian').length, 7);

    sockets.forEach(s => s.close());
  });

  await t.test('3. Everyone can send chat messages in every phase & isolated across rooms', async () => {
    // Room A (4 players)
    const aSockets = [];
    const aIds = [];
    let codeA;

    const aHost = await createClient();
    aSockets.push(aHost);
    await new Promise((r) => aHost.emit('room:create', {
      nickname: 'A1',
      settings: { maxPlayers: 4, undercoverCount: 1 }
    }, (res) => {
      codeA = res.roomCode;
      aIds.push(res.playerId);
      r();
    }));

    // Room B (separate room)
    const bHost = await createClient();
    let bReceived = [];
    bHost.on('chat:message', (m) => bReceived.push(m));
    await new Promise((r) => bHost.emit('room:create', {
      nickname: 'B1',
      settings: { maxPlayers: 4, undercoverCount: 1 }
    }, r));

    // Host sends a message in Lobby BEFORE others join
    const lobbyMsgRes = await new Promise((r) => aHost.emit('chat:send', {
      roomCode: codeA,
      playerId: aIds[0],
      text: 'Welcome to Room A!'
    }, r));
    assert.strictEqual(lobbyMsgRes.success, true);

    // Late joiner receives chat history
    let a2History = null;
    const a2 = await createClient();
    aSockets.push(a2);
    a2.on('chat:history', (hist) => { a2History = hist; });
    await new Promise((r) => a2.emit('room:join', { roomCode: codeA, nickname: 'A2' }, (res) => {
      aIds.push(res.playerId);
      r();
    }));
    await new Promise((r) => setTimeout(r, 80));
    assert.ok(Array.isArray(a2History) && a2History.length === 1);
    assert.strictEqual(a2History[0].text, 'Welcome to Room A!');

    // Players 3 & 4 join
    for (let i = 3; i <= 4; i++) {
      const s = await createClient();
      aSockets.push(s);
      await new Promise((r) => s.emit('room:join', { roomCode: codeA, nickname: `A${i}` }, (res) => {
        aIds.push(res.playerId);
        r();
      }));
      s.emit('room:toggle_ready', { roomCode: codeA, playerId: aIds[i - 1] });
    }
    a2.emit('room:toggle_ready', { roomCode: codeA, playerId: aIds[1] });
    await new Promise((r) => setTimeout(r, 80));

    // Start match -> ROLE_REVEAL
    await new Promise((r) => aHost.emit('game:start', { roomCode: codeA, hostId: aIds[0] }, r));
    const roomA = roomManager.getRoom(codeA);
    assert.strictEqual(roomA.engine.phase, PHASES.ROLE_REVEAL);

    // Chat works during ROLE_REVEAL
    const roleMsg = await new Promise((r) => a2.emit('chat:send', {
      roomCode: codeA,
      playerId: aIds[1],
      text: 'Checking my word!'
    }, r));
    assert.strictEqual(roleMsg.success, true);

    // Advance to CLUE_ROUND
    for (const id of aIds) roomA.engine.playerReadyForClues(id);
    assert.strictEqual(roomA.engine.phase, PHASES.CLUE_ROUND);

    // Player who is NOT the active turn player can still send chat!
    const activeTurnId = roomA.engine.turnOrder[0];
    const nonTurnIdx = aIds.findIndex(id => id !== activeTurnId);
    const nonTurnMsg = await new Promise((r) => aSockets[nonTurnIdx].emit('chat:send', {
      roomCode: codeA,
      playerId: aIds[nonTurnIdx],
      text: "Not my turn but I can still chat!"
    }, r));
    assert.strictEqual(nonTurnMsg.success, true);
    assert.strictEqual(nonTurnMsg.message.isEliminated, false);

    // Eliminated player can still send chat and gets flagged isEliminated: true
    const civ = roomA.engine.players.find(p => p.role === 'civilian');
    civ.isAlive = false;
    const civIdx = aIds.indexOf(civ.id);
    const ghostMsg = await new Promise((r) => aSockets[civIdx].emit('chat:send', {
      roomCode: codeA,
      playerId: civ.id,
      text: 'I was innocent!'
    }, r));
    assert.strictEqual(ghostMsg.success, true);
    assert.strictEqual(ghostMsg.message.isEliminated, true);

    // Verify Room B never received a single message from Room A
    await new Promise((r) => setTimeout(r, 80));
    assert.strictEqual(bReceived.length, 0, 'Chat messages must be strictly isolated per room');

    // Empty message rejected
    const emptyRes = await new Promise((r) => aHost.emit('chat:send', {
      roomCode: codeA,
      playerId: aIds[0],
      text: '   '
    }, r));
    assert.strictEqual(emptyRes.success, false);

    aSockets.forEach(s => s.close());
    bHost.close();
  });

  // Clean Teardown
  handlers.clearAllTimers();
  clearInterval(roomManager.cleanupInterval);
  await new Promise((r) => io.close(r));
});
