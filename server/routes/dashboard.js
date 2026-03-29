const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const dashboardController = require('../controllers/dashboardController');

router.use(auth);

router.get('/stats', dashboardController.stats);
router.get('/risk-alerts', dashboardController.riskAlerts);
router.get('/by-category', dashboardController.byCategory);

module.exports = router;
