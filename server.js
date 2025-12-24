// ==================== SERVER UTAMA ====================
// File: server.js
// Deploy di Railway dengan environment variables

require('dotenv').config();
const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const morgan = require('morgan');

const app = express();
const PORT = process.env.PORT || 3000;

// ==================== KONFIGURASI ====================

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const deviceSecret = process.env.DEVICE_SECRET || 'your-secret-key-123';

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials in environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// ==================== MIDDLEWARE ====================

app.use(express.json({ limit: '10kb' }));
app.use(morgan('combined'));
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 menit
  max: 30, // 30 requests per minute per IP
  message: 'Terlalu banyak request, coba lagi nanti',
  standardHeaders: true,
  legacyHeaders: false
});

const strictLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: 'Rate limit exceeded'
});

// ==================== HELPER FUNCTIONS ====================

// Validasi device key
const validateDeviceKey = (key) => {
  return key === deviceSecret;
};

// Validasi sensor data
const validateSensorData = (data) => {
  const errors = [];
  
  if (!data.device_id || typeof data.device_id !== 'string') {
    errors.push('device_id tidak valid');
  }
  if (typeof data.height_cm !== 'number' || data.height_cm < 0) {
    errors.push('height_cm harus angka positif');
  }
  if (typeof data.flow_m3h !== 'number' || data.flow_m3h < 0) {
    errors.push('flow_m3h harus angka positif');
  }
  if (typeof data.temperature_c !== 'number') {
    errors.push('temperature_c tidak valid');
  }
  
  return {
    valid: errors.length === 0,
    errors: errors
  };
};

// Format data sebelum insert
const formatSensorData = (data) => {
  return {
    device_id: data.device_id,
    height_cm: parseFloat(data.height_cm),
    flow_m3h: parseFloat(data.flow_m3h),
    temperature_c: parseFloat(data.temperature_c),
    timestamp: new Date(data.timestamp || Date.now()).toISOString(),
    created_at: new Date().toISOString()
  };
};

// ==================== ENDPOINTS ====================

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    server: 'WWTP Gateway',
    timestamp: new Date().toISOString()
  });
});

// Test Supabase connection
app.get('/test-connection', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('sensor_readings')
      .select('count', { count: 'exact', head: true });
    
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Supabase connection failed',
        error: error.message
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Supabase connection OK',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message
    });
  }
});

// ==================== MAIN ENDPOINT: RECEIVE SENSOR DATA ====================

app.post('/api/sensor-data', limiter, async (req, res) => {
  try {
    const { device_id, height_cm, flow_m3h, temperature_c, timestamp, device_key } = req.body;
    
    // Validasi device key
    if (!device_key || !validateDeviceKey(device_key)) {
      console.warn(`⚠️ Unauthorized access attempt from ${req.ip}`);
      return res.status(401).json({
        success: false,
        message: 'Invalid device key'
      });
    }
    
    // Validasi payload
    const validation = validateSensorData({
      device_id,
      height_cm,
      flow_m3h,
      temperature_c
    });
    
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: 'Data validation failed',
        errors: validation.errors
      });
    }
    
    // Format data
    const formattedData = formatSensorData({
      device_id,
      height_cm,
      flow_m3h,
      temperature_c,
      timestamp
    });
    
    // Insert ke Supabase
    const { data, error } = await supabase
      .from('sensor_readings')
      .insert([formattedData])
      .select();
    
    if (error) {
      console.error('❌ Supabase insert error:', error);
      return res.status(400).json({
        success: false,
        message: 'Failed to save data',
        error: error.message
      });
    }
    
    console.log(`✅ Data saved for device: ${device_id}`);
    
    res.status(200).json({
      success: true,
      message: 'Data saved successfully',
      data: data[0]
    });
    
  } catch (err) {
    console.error('❌ Server error:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: err.message
    });
  }
});

// ==================== GET SENSOR DATA ====================

app.get('/api/data', limiter, async (req, res) => {
  try {
    const { device_id, limit = 100, offset = 0 } = req.query;
    
    if (!device_id) {
      return res.status(400).json({
        success: false,
        message: 'device_id parameter required'
      });
    }
    
    const { data, error, count } = await supabase
      .from('sensor_readings')
      .select('*', { count: 'exact' })
      .eq('device_id', device_id)
      .order('timestamp', { ascending: false })
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);
    
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Failed to fetch data',
        error: error.message
      });
    }
    
    res.status(200).json({
      success: true,
      data: data,
      count: count,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
    
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: err.message
    });
  }
});

// Get latest reading
app.get('/api/latest/:device_id', limiter, async (req, res) => {
  try {
    const { device_id } = req.params;
    
    const { data, error } = await supabase
      .from('sensor_readings')
      .select('*')
      .eq('device_id', device_id)
      .order('timestamp', { ascending: false })
      .limit(1)
      .single();
    
    if (error) {
      return res.status(404).json({
        success: false,
        message: 'No data found',
        error: error.message
      });
    }
    
    res.status(200).json({
      success: true,
      data: data
    });
    
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: err.message
    });
  }
});

// Get daily statistics
app.get('/api/stats/daily', limiter, async (req, res) => {
  try {
    const { device_id, days = 7 } = req.query;
    
    if (!device_id) {
      return res.status(400).json({
        success: false,
        message: 'device_id parameter required'
      });
    }
    
    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - parseInt(days));
    
    const { data, error } = await supabase
      .from('sensor_readings')
      .select('*')
      .eq('device_id', device_id)
      .gte('timestamp', fromDate.toISOString())
      .order('timestamp', { ascending: true });
    
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Failed to fetch stats',
        error: error.message
      });
    }
    
    // Calculate stats
    if (data.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No data available',
        stats: null
      });
    }
    
    const heights = data.map(d => d.height_cm);
    const flows = data.map(d => d.flow_m3h);
    const temps = data.map(d => d.temperature_c);
    
    const stats = {
      device_id,
      period_days: parseInt(days),
      total_readings: data.length,
      height_cm: {
        min: Math.min(...heights),
        max: Math.max(...heights),
        avg: (heights.reduce((a, b) => a + b) / heights.length).toFixed(2)
      },
      flow_m3h: {
        min: Math.min(...flows),
        max: Math.max(...flows),
        avg: (flows.reduce((a, b) => a + b) / flows.length).toFixed(2)
      },
      temperature_c: {
        min: Math.min(...temps),
        max: Math.max(...temps),
        avg: (temps.reduce((a, b) => a + b) / temps.length).toFixed(2)
      },
      generated_at: new Date().toISOString()
    };
    
    res.status(200).json({
      success: true,
      stats: stats
    });
    
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: err.message
    });
  }
});

// ==================== ERROR HANDLING ====================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.path
  });
});

app.use((err, req, res, next) => {
  console.error('❌ Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Server error'
  });
});

// ==================== START SERVER ====================

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║   WWTP Gateway Server Started 🚀       ║
║   Port: ${PORT}                             ║
║   Supabase: Connected ✅               ║
║   Rate Limit: 30 req/min               ║
╚════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('📍 SIGTERM received, shutting down gracefully');
  process.exit(0);
});