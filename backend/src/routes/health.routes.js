const express = require('express');
const db = require('../database/connection');

function createHealthRouter({ isShuttingDown = () => false, logger } = {}) {
  const router = express.Router();

  router.get('/live', (_req, res) => {
    if (isShuttingDown()) {
      return res.status(503).json({
        success: false,
        status: 'shutting_down',
        message: 'Service is shutting down.',
      });
    }
    return res.status(200).json({
      success: true,
      status: 'ok',
      message: 'API process is live.',
    });
  });

  router.get('/ready', async (_req, res) => {
    if (isShuttingDown()) {
      return res.status(503).json({
        success: false,
        status: 'shutting_down',
        message: 'Service is shutting down.',
      });
    }
    try {
      await db.checkConnection();
      return res.status(200).json({
        success: true,
        status: 'ready',
        message: 'Database connection is healthy.',
      });
    } catch (err) {
      if (logger) {
        logger.error('Readiness check failed', { errorMessage: err.message });
      }
      return res.status(503).json({
        success: false,
        status: 'not_ready',
        message: 'Database is unavailable.',
      });
    }
  });

  return router;
}

module.exports = {
  createHealthRouter,
};
