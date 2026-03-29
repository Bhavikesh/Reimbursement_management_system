const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const roleGuard = require('../middleware/roleGuard');
const approvalController = require('../controllers/approvalController');

router.use(auth);

router.get('/pending', approvalController.pending);
router.post('/:id/approve', roleGuard('manager', 'admin'), approvalController.approve);
router.post('/:id/reject', roleGuard('manager', 'admin'), approvalController.reject);

// Admin Override (operates on expense ID directly)
router.post('/expense/:id/force-approve', roleGuard('admin'), approvalController.forceApprove);
router.post('/expense/:id/force-reject', roleGuard('admin'), approvalController.forceReject);

module.exports = router;
