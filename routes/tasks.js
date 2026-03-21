const express  = require('express');
const Task     = require('../models/Task');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Tüm rotalar JWT korumalı
router.use(protect);

// ── GET /api/tasks ────────────────────────────────────────────────────────
// Giriş yapan kullanıcının tüm görevlerini getir
router.get('/', async (req, res) => {
  try {
    const tasks = await Task.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ ok: true, tasks });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Görevler alınamadı.' });
  }
});

// ── POST /api/tasks ───────────────────────────────────────────────────────
// Yeni görev ekle
router.post('/', async (req, res) => {
  try {
    const { text, cat, date } = req.body;

    if (!text || !cat) {
      return res.status(400).json({ ok: false, error: 'Görev metni ve kategori zorunludur.' });
    }

    const task = await Task.create({
      user: req.user._id,
      text,
      cat,
      date: date || '',
      done: false,
    });

    res.status(201).json({ ok: true, task });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Görev eklenemedi.' });
  }
});

// ── PUT /api/tasks/:id ────────────────────────────────────────────────────
// Görevi güncelle (tamamlandı/tamamlanmadı veya metin)
router.put('/:id', async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });

    if (!task) {
      return res.status(404).json({ ok: false, error: 'Görev bulunamadı.' });
    }

    // Sadece gönderilen alanları güncelle
    const { text, cat, date, done } = req.body;
    if (text  !== undefined) task.text = text;
    if (cat   !== undefined) task.cat  = cat;
    if (date  !== undefined) task.date = date;
    if (done  !== undefined) task.done = done;

    await task.save();
    res.json({ ok: true, task });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Görev güncellenemedi.' });
  }
});

// ── DELETE /api/tasks/:id ─────────────────────────────────────────────────
// Görevi sil
router.delete('/:id', async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user._id });

    if (!task) {
      return res.status(404).json({ ok: false, error: 'Görev bulunamadı.' });
    }

    res.json({ ok: true, message: 'Görev silindi.' });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Görev silinemedi.' });
  }
});

module.exports = router;
