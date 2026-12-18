const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const {timingSafeEqual}=require('node:crypto');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Admin = require('../models/Admin');
const auth = require('../middleware/auth');
const sessionCookie = req => ({httpOnly:true,secure:process.env.NODE_ENV==='production'||req.get('origin')?.startsWith('https://'),
    sameSite:'strict',path:'/',maxAge:86400000});
router.post('/logout', auth, async(req,res,next)=>{
    try{
        await User.updateOne({_id:req.user._id},{$inc:{sessionVersion:1}});
        const {maxAge,...options}=sessionCookie(req);
        res.clearCookie('hexSession',options);
        res.json({success:true});
    }catch(error){next(error);}
});

// @route   POST /api/auth/register
// @desc    Register a new user (users only, not admins)
// @access  Public
function allowRegistration(req,res,next) {
    const configured=process.env.PILOT_INVITE_CODE;
    const supplied=typeof req.body?.invite==='string'?req.body.invite:'';
    const allowed=configured&&configured.length>=16&&Buffer.byteLength(supplied)===Buffer.byteLength(configured)&&
        timingSafeEqual(Buffer.from(supplied),Buffer.from(configured));
    if(process.env.ALLOW_REGISTRATION==='true'||allowed)return next();
    return res.status(403).json({success:false,message:'A valid pilot invitation code is required.'});
}
router.post('/register', allowRegistration, [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Please enter a valid email'),
    body('password').isLength({ min: 10, max: 72 }).withMessage('Password must be 10–72 characters')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { name, email, password } = req.body;

        // Check if user exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'Email already registered as a user'
            });
        }

        // Check if registered as admin
        const existingAdmin = await Admin.findOne({ email });
        if (existingAdmin) {
            return res.status(400).json({
                success: false,
                message: 'This email is reserved for an admin account. Please use a different email or contact support.'
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user
        const user = await User.create({
            name,
            email,
            password: hashedPassword
        });

        // Generate token with type identifier
        const token = jwt.sign(
            { userId: user._id, type: 'user', version: user.sessionVersion || 0 },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.cookie('hexSession', token, sessionCookie(req));
        res.status(201).json({
            success: true,
            message: 'Registration successful',
            data: {

                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    type: 'user'
                }
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during registration'
        });
    }
});

// @route   POST /api/auth/login
// @desc    Login user (users only, not admins)
// @access  Public
router.post('/login', [
    body('email').isEmail().withMessage('Please enter a valid email'),
    body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { email, password } = req.body;

        // Find user (only in users collection)
        const user = await User.findOne({ email });
        if (!user) {
            // Role detection: Check if it's an admin trying to login here
            const admin = await Admin.findOne({ email });
            if (admin) {
                return res.status(401).json({
                    success: false,
                    message: 'This is an admin account. Please use the Admin Login page to sign in.'
                });
            }

            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Check if active
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Account is deactivated'
            });
        }

        // Check password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Update last login
        user.lastLogin = new Date();
        await user.save();

        // Generate token with type identifier
        const token = jwt.sign(
            { userId: user._id, type: 'user', version: user.sessionVersion || 0 },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.cookie('hexSession', token, sessionCookie(req));
        res.json({
            success: true,
            message: 'Login successful',
            data: {

                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    type: 'user'
                }
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during login'
        });
    }
});

// @route   GET /api/auth/me
// @desc    Get current user
// @access  Private
router.get('/me', auth, async (req, res) => {
    res.json({
        success: true,
        data: {
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                type: 'user',
                createdAt: req.user.createdAt
            }
        }
    });
});

// @route   PUT /api/auth/profile
// @desc    Update profile
// @access  Private
router.put('/profile', auth, [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { name } = req.body;
        const user = await User.findById(req.user._id);

        if (name) user.name = name;
        await user.save();

        res.json({
            success: true,
            message: 'Profile updated',
            data: {
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    type: 'user'
                }
            }
        });
    } catch (error) {
        console.error('Profile update error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;
