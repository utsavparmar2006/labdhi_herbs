import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../models/User.model.js';
import Subscriber from '../models/Subscriber.model.js';
import { AuthRequest } from '../middlewares/auth.middleware.js';
import { sendEmail } from '../utils/mailer.js';

// Helper function to generate Access & Refresh tokens and save Refresh Token to DB
const generateAccessAndRefreshTokens = async (
  userId: string
): Promise<{ accessToken: string; refreshToken: string }> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new Error('User not found');
  }

  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();

  user.refreshToken = refreshToken;
  await user.save({ validateBeforeSave: false });

  return { accessToken, refreshToken };
};

// Cookie options for secure HTTP-only cookies
const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
});

/**
 * @desc    Register a new user account
 * @route   POST /api/v1/auth/register
 * @access  Public
 */
export const registerUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      res.status(400).json({
        success: false,
        message: 'Please provide name, email, and password',
      });
      return;
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      res.status(409).json({
        success: false,
        message: 'Account with this email already exists',
      });
      return;
    }

    // Check if user has already subscribed with this email earlier
    const existingSubscriber = await Subscriber.findOne({ email: email.toLowerCase() });
    const isSubscribed = !!(existingSubscriber && existingSubscriber.status !== 'unsubscribed');

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      phone: phone || '',
      role: 'user',
      isSubscribed,
    });

    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(
      user._id.toString()
    );

    const cookieOptions = getCookieOptions();

    res
      .status(201)
      .cookie('accessToken', accessToken, {
        ...cookieOptions,
        maxAge: 24 * 60 * 60 * 1000, // 1 day
      })
      .cookie('refreshToken', refreshToken, {
        ...cookieOptions,
        maxAge: 10 * 24 * 60 * 60 * 1000, // 10 days
      })
      .json({
        success: true,
        message: 'Account created successfully!',
        data: {
          user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            isSubscribed: !!user.isSubscribed,
            createdAt: user.createdAt,
          },
          accessToken,
        },
      });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Login user & return Access & Refresh Tokens
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
export const loginUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
      return;
    }

    // Find user with password field explicitly selected
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
      return;
    }

    const isPasswordValid = await user.isPasswordCorrect(password);
    if (!isPasswordValid) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
      return;
    }

    // If logging in via Admin portal, enforce admin or order_manager role strictly
    if (req.body.adminOnly && user.role !== 'admin' && user.role !== 'order_manager') {
      res.status(403).json({
        success: false,
        message: 'Access Denied: This account does not have administrator or order manager privileges.',
      });
      return;
    }

    // Sync subscription status with Subscriber collection
    let isSubscribed = !!user.isSubscribed;
    if (!isSubscribed) {
      const existingSubscriber = await Subscriber.findOne({ email: user.email.toLowerCase() });
      if (existingSubscriber && existingSubscriber.status !== 'unsubscribed') {
        isSubscribed = true;
        user.isSubscribed = true;
      }
    }

    user.lastLoginAt = new Date();
    user.isOnline = true;
    await user.save();

    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(
      user._id.toString()
    );

    const cookieOptions = getCookieOptions();

    res
      .status(200)
      .cookie('accessToken', accessToken, {
        ...cookieOptions,
        maxAge: 24 * 60 * 60 * 1000, // 1 day
      })
      .cookie('refreshToken', refreshToken, {
        ...cookieOptions,
        maxAge: 10 * 24 * 60 * 60 * 1000, // 10 days
      })
      .json({
        success: true,
        message: 'Login successful!',
        data: {
          user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            isSubscribed,
            createdAt: user.createdAt,
          },
          accessToken,
        },
      });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Refresh Access Token using Refresh Token
 * @route   POST /api/v1/auth/refresh-token
 * @access  Public
 */
export const refreshAccessToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const incomingRefreshToken =
      req.cookies?.refreshToken || req.body?.refreshToken;

    if (!incomingRefreshToken) {
      res.status(401).json({
        success: false,
        message: 'Unauthorized - Refresh Token missing',
      });
      return;
    }

    const secret =
      process.env.REFRESH_TOKEN_SECRET || 'fallback_refresh_token_secret_2026';

    const decoded = jwt.verify(incomingRefreshToken, secret) as { _id: string };

    const user = await User.findById(decoded._id).select('+refreshToken');

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid Refresh Token - User does not exist',
      });
      return;
    }

    if (incomingRefreshToken !== user.refreshToken) {
      res.status(401).json({
        success: false,
        message: 'Refresh Token expired or already used',
      });
      return;
    }

    const { accessToken, refreshToken: newRefreshToken } =
      await generateAccessAndRefreshTokens(user._id.toString());

    const cookieOptions = getCookieOptions();

    res
      .status(200)
      .cookie('accessToken', accessToken, {
        ...cookieOptions,
        maxAge: 24 * 60 * 60 * 1000, // 1 day
      })
      .cookie('refreshToken', newRefreshToken, {
        ...cookieOptions,
        maxAge: 10 * 24 * 60 * 60 * 1000, // 10 days
      })
      .json({
        success: true,
        message: 'Access Token refreshed successfully',
        data: {
          accessToken,
          refreshToken: newRefreshToken,
        },
      });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired Refresh Token',
    });
  }
};

/**
 * @desc    Logout user & invalidate refresh token
 * @route   POST /api/v1/auth/logout
 * @access  Private
 */
export const logoutUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const targetUserId = req.user?._id;
    const incomingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    if (targetUserId) {
      await User.findByIdAndUpdate(
        targetUserId,
        {
          $set: { isOnline: false },
          $unset: { refreshToken: 1 },
        },
        { new: true }
      );
    } else if (incomingRefreshToken) {
      await User.findOneAndUpdate(
        { refreshToken: incomingRefreshToken },
        {
          $set: { isOnline: false },
          $unset: { refreshToken: 1 },
        }
      );
    }

    const cookieOptions = getCookieOptions();

    res
      .status(200)
      .clearCookie('accessToken', cookieOptions)
      .clearCookie('refreshToken', cookieOptions)
      .json({
        success: true,
        message: 'Logged out successfully',
      });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get currently logged in user profile
 * @route   GET /api/v1/auth/me
 * @access  Private
 */
export const getCurrentUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    let isSubscribed = !!req.user.isSubscribed;
    if (!isSubscribed && req.user.email) {
      const existingSubscriber = await Subscriber.findOne({ email: req.user.email.toLowerCase() });
      if (existingSubscriber && existingSubscriber.status !== 'unsubscribed') {
        isSubscribed = true;
        req.user.isSubscribed = true;
        await req.user.save();
      }
    }

    const userObj = req.user.toObject ? req.user.toObject() : { ...req.user };
    userObj.isSubscribed = isSubscribed;

    res.status(200).json({
      success: true,
      data: {
        user: userObj,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update current logged-in user profile
 * @route   PUT /api/v1/auth/profile
 * @access  Private
 */
export const updateUserProfile = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user?._id) {
      res.status(401).json({
        success: false,
        message: 'Unauthorized request',
      });
      return;
    }

    const { name, phone, address, city, state, pincode } = req.body;

    if (!name || name.trim().length < 2) {
      res.status(400).json({
        success: false,
        message: 'Name must be at least 2 characters long',
      });
      return;
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404).json({
        success: false,
        message: 'User account not found',
      });
      return;
    }

    user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (address !== undefined) user.address = address.trim();
    if (city !== undefined) user.city = city.trim();
    if (state !== undefined) user.state = state.trim();
    if (pincode !== undefined) user.pincode = pincode.trim();

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully!',
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          address: user.address,
          city: user.city,
          state: user.state,
          pincode: user.pincode,
          role: user.role,
          createdAt: user.createdAt,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Change current logged-in user password
 * @route   PUT /api/v1/auth/change-password
 * @access  Private
 */
export const changeUserPassword = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user?._id) {
      res.status(401).json({
        success: false,
        message: 'Unauthorized request',
      });
      return;
    }

    const { currentPassword, newPassword } = req.body;

    if (!newPassword) {
      res.status(400).json({
        success: false,
        message: 'New password is required',
      });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long',
      });
      return;
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      res.status(404).json({
        success: false,
        message: 'User not found',
      });
      return;
    }

    if (currentPassword) {
      const isMatch = await user.isPasswordCorrect(currentPassword);
      if (!isMatch) {
        res.status(400).json({
          success: false,
          message: 'Current password is incorrect',
        });
        return;
      }
    } else if (user.role !== 'admin') {
      res.status(400).json({
        success: false,
        message: 'Current password is required',
      });
      return;
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully!',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Request password reset OTP for forgotten password
 * @route   POST /api/v1/auth/forgot-password
 * @access  Public
 */
export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({
        success: false,
        message: 'Please provide your registered email address',
      });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      res.status(404).json({
        success: false,
        message: 'No registered account found with this email address. Please check your email or register.',
      });
      return;
    }

    // Generate a secure 6-digit numeric OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');

    user.resetPasswordOtp = hashedOtp;
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes validity
    await user.save({ validateBeforeSave: false });

    console.log(`[Auth] Password Reset OTP for ${normalizedEmail}: ${otp}`);

    // Dispatch OTP email to user inbox
    try {
      await sendEmail({
        to: normalizedEmail,
        subject: '🌿 Labdhi Herbs - Password Reset Verification Code',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 25px; background: #F8F6F0; border-radius: 12px; border: 1px solid #EFE9DD;">
            <div style="text-align: center; margin-bottom: 20px;">
              <h2 style="color: #14261E; margin-bottom: 6px;">Labdhi Herbs</h2>
              <p style="color: #666; font-size: 13px; margin: 0;">Authentic Ayurvedic Health & Wellness</p>
            </div>
            <div style="background: #ffffff; padding: 20px; border-radius: 8px; border: 1px solid #e2ddd3;">
              <h3 style="color: #14261E; margin-top: 0;">Password Reset Request</h3>
              <p style="color: #444; font-size: 14px; line-height: 1.6;">Hello <strong>${user.name || 'Valued Customer'}</strong>,</p>
              <p style="color: #444; font-size: 14px; line-height: 1.6;">We received a request to reset your password for your Labdhi Herbs account.</p>
              <div style="margin: 20px 0; padding: 15px; background: #F8F6F0; border-radius: 8px; border: 2px dashed #14261E; text-align: center;">
                <p style="margin: 0; font-size: 13px; color: #666; text-transform: uppercase; letter-spacing: 1px;">Your 6-Digit Verification Code</p>
                <p style="margin: 8px 0 0 0; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #14261E;">${otp}</p>
              </div>
              <p style="font-size: 12px; color: #777; line-height: 1.5;">This code is valid for <strong>15 minutes</strong>. If you did not request this password reset, you can safely ignore this email.</p>
            </div>
          </div>
        `,
      });
    } catch (mailErr) {
      console.error('[Auth] Failed to send password reset email:', mailErr);
    }

    res.status(200).json({
      success: true,
      message: `A 6-digit verification code has been sent to ${normalizedEmail}.`,
      // Return devOtp in non-production for zero-friction testing
      ...(process.env.NODE_ENV !== 'production' && { devOtp: otp }),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Verify password reset OTP
 * @route   POST /api/v1/auth/verify-reset-otp
 * @access  Public
 */
export const verifyResetOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      res.status(400).json({
        success: false,
        message: 'Email and 6-digit verification code are required',
      });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+resetPasswordOtp +resetPasswordExpires');

    if (!user || !user.resetPasswordOtp || !user.resetPasswordExpires) {
      res.status(400).json({
        success: false,
        message: 'No active password reset request found for this email. Please request a new code.',
      });
      return;
    }

    if (user.resetPasswordExpires < new Date()) {
      res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please request a new code.',
      });
      return;
    }

    const hashedOtp = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
    if (hashedOtp !== user.resetPasswordOtp) {
      res.status(400).json({
        success: false,
        message: 'Invalid verification code. Please check and try again.',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Verification code confirmed successfully.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reset user password using verified OTP and log in
 * @route   POST /api/v1/auth/reset-password
 * @access  Public
 */
export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      res.status(400).json({
        success: false,
        message: 'Email, verification code, and new password are required',
      });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long',
      });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+resetPasswordOtp +resetPasswordExpires');

    if (!user || !user.resetPasswordOtp || !user.resetPasswordExpires) {
      res.status(400).json({
        success: false,
        message: 'No active password reset request found. Please request a new code.',
      });
      return;
    }

    if (user.resetPasswordExpires < new Date()) {
      res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please request a new code.',
      });
      return;
    }

    const hashedOtp = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
    if (hashedOtp !== user.resetPasswordOtp) {
      res.status(400).json({
        success: false,
        message: 'Invalid 6-digit verification code. Please try again.',
      });
      return;
    }

    // Set new password (pre-save hook will hash it with bcrypt)
    user.password = newPassword;
    user.resetPasswordOtp = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // Automatically generate authentication tokens for seamless auto-login
    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(String(user._id));
    res.cookie('accessToken', accessToken, getCookieOptions());
    res.cookie('refreshToken', refreshToken, getCookieOptions());

    res.status(200).json({
      success: true,
      message: 'Your password has been reset successfully! Welcome back.',
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
        },
        accessToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

