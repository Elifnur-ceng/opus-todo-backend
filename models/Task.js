const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    text: {
      type: String,
      required: [true, 'Görev metni zorunludur'],
      trim: true,
      maxlength: [500, 'Görev metni en fazla 500 karakter olabilir'],
    },
    cat: {
      type: String,
      required: true,
      enum: ['personal', 'work', 'health', 'shopping', 'coding', 'finance', 'education', 'fitness'],
    },
    done: {
      type: Boolean,
      default: false,
    },
    date: {
      type: String, // "2026-03-25" formatında
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Task', TaskSchema);
