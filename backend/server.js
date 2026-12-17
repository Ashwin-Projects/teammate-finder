require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const { PrismaClient } = require('@prisma/client');

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const matchRoutes = require('./routes/match');
const teamRoutes = require('./routes/team');
const chatRoutes = require('./routes/chat');
const aiRoutes = require('./routes/ai');
const suggestionRoutes = require('./routes/suggestions');
const competitionRoutes = require('./routes/competition');
const {
  authenticateSocketToken,
  isTeamMember,
  validateMessageContent,
  buildMessageData,
  userRoom
} = require('./utils/socketAuth');

const app = express();
const server = http.createServer(app);
const prisma = new PrismaClient();

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/match', matchRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/suggestions', suggestionRoutes);
app.use('/api/competitions', competitionRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Socket.io setup
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true
  }
});

// Expose io to routes so membership changes can revoke live room access
app.set('io', io);

const findMembership = (teamId, userId) =>
  prisma.teamMember.findUnique({ where: { teamId_userId: { teamId, userId } } });

// Authenticate every socket in the handshake; reject if the JWT is missing or invalid
io.use((socket, next) => {
  try {
    socket.data.userId = authenticateSocketToken(socket.handshake.auth?.token, process.env.JWT_SECRET);
    next();
  } catch (error) {
    next(new Error('Unauthorized'));
  }
});

// Socket.io connection handling
io.on('connection', (socket) => {
  const userId = socket.data.userId;
  console.log('User connected:', socket.id, userId);
  // Personal room lets membership changes evict all of this user's sockets at once
  socket.join(userRoom(userId));

  // Join team room (members only)
  socket.on('join_team', async (teamId) => {
    try {
      if (!(await isTeamMember(findMembership, teamId, userId))) {
        socket.emit('error', { message: 'Not authorized to join this team' });
        return;
      }
      socket.join(teamId);
    } catch (error) {
      console.error('Error joining team:', error);
      socket.emit('error', { message: 'Failed to join team' });
    }
  });

  // Handle chat messages; sender identity always comes from the authenticated socket
  socket.on('send_message', async (data) => {
    try {
      const teamId = data?.teamId;
      const validation = validateMessageContent(data?.content);
      if (!validation.ok) {
        socket.emit('error', { message: validation.error });
        return;
      }
      if (!(await isTeamMember(findMembership, teamId, userId))) {
        socket.emit('error', { message: 'Not authorized to message this team' });
        return;
      }

      // Save message to database
      const message = await prisma.message.create({
        data: buildMessageData({ teamId, content: validation.content }, userId),
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      });

      // Broadcast to team room
      io.to(teamId).emit('receive_message', {
        id: message.id,
        teamId: message.teamId,
        content: message.content,
        senderId: message.senderId,
        senderName: message.sender.name,
        createdAt: message.createdAt
      });
    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  // Notify team members to refresh; members only, server-built payload (no client data relayed)
  socket.on('team_update', async (data) => {
    try {
      const teamId = data?.teamId;
      if (!(await isTeamMember(findMembership, teamId, userId))) return;
      io.to(teamId).emit('team_updated', { teamId });
    } catch (error) {
      console.error('Error handling team update:', error);
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Something went wrong!',
    message: err.message 
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Socket.io ready for connections`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});