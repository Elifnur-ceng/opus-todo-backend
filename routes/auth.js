const express = require('express');
const jwt     = require('jsonwebtoken');
const User    = require('../models/User');

const router = express.Router();

// JWT token oluştur
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

// ── POST /api/auth/register ───────────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validasyon
    if (!name || !email || !password) {
      return res.status(400).json({ ok: false, error: 'Tüm alanları doldurun.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ ok: false, error: 'Şifre en az 6 karakter olmalı.' });
    }

    // E-posta daha önce kayıtlı mı?
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.status(409).json({ ok: false, error: 'Bu e-posta zaten kayıtlı.' });
    }

    // Kullanıcı oluştur
    const user = await User.create({ name, email: email.toLowerCase(), password });

    res.status(201).json({
      ok: true,
      token: generateToken(user._id),
      user: {
        id:    user._id,
        name:  user.name,
        email: user.email,
      },
    });
  } catch (err) {
    console.error('Register hatası:', err.message);
    res.status(500).json({ ok: false, error: 'Sunucu hatası, tekrar deneyin.' });
  }
});

// ── POST /api/auth/login ──────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ ok: false, error: 'E-posta ve şifre gereklidir.' });
    }

    // Kullanıcıyı bul (şifreyi de getir)
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({ ok: false, error: 'Bu e-posta kayıtlı değil.' });
    }

    // Şifre doğru mu?
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ ok: false, error: 'Şifre hatalı.' });
    }

    res.json({
      ok: true,
      token: generateToken(user._id),
      user: {
        id:    user._id,
        name:  user.name,
        email: user.email,
      },
    });
  } catch (err) {
    console.error('Login hatası:', err.message);
    res.status(500).json({ ok: false, error: 'Sunucu hatası, tekrar deneyin.' });
  }
});

// ── GET /api/auth/me ──────────────────────────────────────────────────────
const { protect } = require('../middleware/auth');

router.get('/me', protect, async (req, res) => {
  res.json({ ok: true, user: { id: req.user._id, name: req.user.name, email: req.user.email } });
});

module.exports = router;
