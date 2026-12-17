const express = require('express');
const authMiddleware = require('../middleware/auth');
const adminMiddleware = require('../middleware/admin');
const competitionService = require('../services/competition.service');

const router = express.Router();

// List competitions (Public / Authenticated)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { status, search, limit, offset } = req.query;
    const isAdmin = await competitionService.isUserAdmin(req.userId);
    const result = await competitionService.listCompetitions({
      status,
      search,
      limit,
      offset,
      isAdmin,
      userId: req.userId
    });
    res.json(result);
  } catch (error) {
    console.error('List competitions error:', error);
    res.status(error.statusCode || 500).json({ error: error.message || 'Failed to fetch competitions' });
  }
});

// Get competition by ID
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const isAdmin = await competitionService.isUserAdmin(req.userId);
    const competition = await competitionService.getCompetitionById(req.params.id, { isAdmin });
    res.json({ competition });
  } catch (error) {
    console.error('Get competition error:', error);
    res.status(error.statusCode || 500).json({ error: error.message || 'Failed to fetch competition' });
  }
});

// Join a competition (APPROVED or ACTIVE only; idempotent)
router.post('/:id/join', authMiddleware, async (req, res) => {
  try {
    const membership = await competitionService.joinCompetition(req.params.id, req.userId);
    res.json({ message: 'Joined competition', membership });
  } catch (error) {
    console.error('Join competition error:', error);
    res.status(error.statusCode || 500).json({ error: error.statusCode ? error.message : 'Failed to join competition' });
  }
});

// Leave a competition (idempotent)
router.delete('/:id/join', authMiddleware, async (req, res) => {
  try {
    await competitionService.leaveCompetition(req.params.id, req.userId);
    res.json({ message: 'Left competition' });
  } catch (error) {
    console.error('Leave competition error:', error);
    res.status(error.statusCode || 500).json({ error: error.statusCode ? error.message : 'Failed to leave competition' });
  }
});

// Create new competition (Admin only)
router.post('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const competition = await competitionService.createCompetition(req.body, req.userId);
    res.status(201).json({
      message: 'Competition created successfully',
      competition
    });
  } catch (error) {
    console.error('Create competition error:', error);
    res.status(error.statusCode || 500).json({ error: error.message || 'Failed to create competition' });
  }
});

// Update competition (Admin only)
router.put('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const competition = await competitionService.updateCompetition(req.params.id, req.body);
    res.json({
      message: 'Competition updated successfully',
      competition
    });
  } catch (error) {
    console.error('Update competition error:', error);
    res.status(error.statusCode || 500).json({ error: error.message || 'Failed to update competition' });
  }
});

// Update competition status (Admin only)
router.patch('/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ error: 'Status field is required' });
    }
    const competition = await competitionService.updateCompetitionStatus(req.params.id, status);
    res.json({
      message: 'Competition status updated successfully',
      competition
    });
  } catch (error) {
    console.error('Update competition status error:', error);
    res.status(error.statusCode || 500).json({ error: error.message || 'Failed to update competition status' });
  }
});

module.exports = router;
