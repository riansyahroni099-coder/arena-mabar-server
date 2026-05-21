const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" }
});

let rooms = {}; 

io.on('connection', (socket) => {
    socket.emit('list-rooms', Object.keys(rooms));

    socket.on('check-room-action', ({ action, roomName, playerName, playerColor }) => {
        if (action === 'join' && !rooms[roomName]) {
            socket.emit('error-message', 'Room tidak ditemukan! Silakan buat baru.');
            return;
        }
        if (action === 'create' && rooms[roomName]) {
            socket.emit('error-message', 'Nama room sudah dipakai orang lain!');
            return;
        }

        if (!rooms[roomName]) {
            rooms[roomName] = { players: {} };
        }

        const currentPlayersCount = Object.keys(rooms[roomName].players).length;
        if (currentPlayersCount >= 7) {
            socket.emit('error-message', 'Room penuh! (Maksimal 7 pemain)');
            return;
        }

        socket.join(roomName);
        rooms[roomName].players[socket.id] = {
            id: socket.id,
            name: playerName || 'Player',
            color: playerColor,
            x: 1500, y: 1500, angle: 0, score: 0, hp: 100
        };

        socket.emit('joined-success', roomName);
        io.emit('list-rooms', Object.keys(rooms));
        io.to(roomName).emit('update-players', rooms[roomName].players);
    });

    socket.on('player-movement', ({ roomName, x, y, angle, score, hp }) => {
        if (rooms[roomName] && rooms[roomName].players[socket.id]) {
            let p = rooms[roomName].players[socket.id];
            p.x = x; p.y = y; p.angle = angle; p.score = score; p.hp = hp;
            socket.to(roomName).emit('update-players', rooms[roomName].players);
        }
    });

    socket.on('disconnect', () => {
        Object.keys(rooms).forEach(roomName => {
            if (rooms[roomName].players[socket.id]) {
                delete rooms[roomName].players[socket.id];
                if (Object.keys(rooms[roomName].players).length === 0) {
                    delete rooms[roomName];
                } else {
                    io.to(roomName).emit('update-players', rooms[roomName].players);
                }
            }
        });
        io.emit('list-rooms', Object.keys(rooms));
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server jalan di port ${PORT}`);
});