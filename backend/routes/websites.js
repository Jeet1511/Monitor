const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Website = require('../models/Website');
const PingLog = require('../models/PingLog');
const auth = require('../middleware/auth');
const pingService = require('../services/pingService');

// @route   GET /api/websites
// @desc    Get all websites for current user
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const websites = await Website.find({ userId: req.user._id })
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            data: { websites }
        });
    } catch (error) {
        console.error('Fetch websites error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// @route   GET /api/websites/:id
// @desc    Get single website with logs
// @access  Private
router.get('/:id', auth, async (req, res) => {
    try {
        const website = await Website.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!website) {
            return res.status(404).json({
                success: false,
                message: 'Website not found'
            });
        }

        const logs = await PingLog.find({ websiteId: website._id })
            .sort({ createdAt: -1 })
            .limit(50);

        res.json({
            success: true,
            data: { website, logs }
        });
    } catch (error) {
        console.error('Fetch website error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// @route   POST /api/websites
// @desc    Add new website
// @access  Private
router.post('/', auth, [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('url').isURL().withMessage('Please enter a valid URL'),
    body('pingInterval').optional().isIn([1, 5, 15, 30, 60]).withMessage('Invalid ping interval')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { name, url, pingInterval, ...otherSettings } = req.body;

        const existingWebsite = await Website.findOne({
            userId: req.user._id,
            url
        });

        if (existingWebsite) {
            return res.status(400).json({
                success: false,
                message: 'This URL is already being monitored'
            });
        }

        const website = await Website.create({
            userId: req.user._id,
            name,
            url,
            monitoring: {
                interval: pingInterval || 5,
                ...otherSettings.monitoring
            },
            ...otherSettings
        });

        // Trigger immediate ping
        pingService.pingWebsite(website).catch(err => console.error('Initial ping error:', err));

        res.status(201).json({
            success: true,
            message: 'Website added successfully',
            data: { website }
        });
    } catch (error) {
        console.error('Add website error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// @route   PUT /api/websites/:id
// @desc    Update website
// @access  Private
router.put('/:id', auth, [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('pingInterval').optional().isIn([1, 5, 15, 30, 60]).withMessage('Invalid ping interval'),
    body('isActive').optional().isBoolean().withMessage('isActive must be boolean')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const website = await Website.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!website) {
            return res.status(404).json({
                success: false,
                message: 'Website not found'
            });
        }

        const { name, pingInterval, isActive, monitoring, expected, headers, keepAlive, alerting } = req.body;

        if (name !== undefined) website.name = name;
        if (isActive !== undefined) website.isActive = isActive;

        // Complex objects merge
        if (pingInterval !== undefined) website.monitoring.interval = pingInterval;
        if (monitoring) website.monitoring = { ...website.monitoring, ...monitoring };
        if (expected) website.expected = { ...website.expected, ...expected };
        if (headers) website.headers = headers;
        if (keepAlive) website.keepAlive = { ...website.keepAlive, ...keepAlive };
        if (alerting) website.alerting = { ...website.alerting, ...alerting };

        await website.save();

        res.json({
            success: true,
            message: 'Website updated',
            data: { website }
        });
    } catch (error) {
        console.error('Update website error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// @route   DELETE /api/websites/:id
// @desc    Delete website
// @access  Private
router.delete('/:id', auth, async (req, res) => {
    try {
        const website = await Website.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!website) {
            return res.status(404).json({
                success: false,
                message: 'Website not found'
            });
        }

        await PingLog.deleteMany({ websiteId: website._id });
        await website.deleteOne();

        res.json({
            success: true,
            message: 'Website deleted'
        });
    } catch (error) {
        console.error('Delete website error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// @route   POST /api/websites/:id/ping
// @desc    Manually trigger ping for a website
// @access  Private
router.post('/:id/ping', auth, async (req, res) => {
    try {
        const website = await Website.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!website) {
            return res.status(404).json({
                success: false,
                message: 'Website not found'
            });
        }

        const result = await pingService.pingWebsite(website);

        res.json({
            success: true,
            message: result.success ? 'Ping completed' : 'Ping failed',
            data: { website }
        });
    } catch (error) {
        console.error('Manual ping error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;


module.exports = router;
