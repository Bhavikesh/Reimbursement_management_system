const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const roleGuard = require('../middleware/roleGuard');
const rulesController = require('../controllers/rulesController');

router.use(auth);
router.use(roleGuard('admin'));

router.get('/', rulesController.list);
router.post('/', rulesController.create);
router.put('/:id', rulesController.update);
router.delete('/:id', rulesController.remove);

module.exports = router;
