// ============================================================================
// FILE: scheduled-tasks.js
// Setup scheduled aggregation & cleanup tasks untuk Supabase
// Paste code ini ke Railway project (jalankan async di background)
// ============================================================================

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// ============================================================================
// SCHEDULED TASK 1: Hourly Aggregation (every hour)
// ============================================================================
async function scheduleHourlyAggregation() {
  console.log('⏰ Hourly Aggregation Scheduled');
  
  setInterval(async () => {
    try {
      console.log('🔄 Running hourly aggregation...');
      
      const { data, error } = await supabase.rpc('aggregate_to_hourly');
      
      if (error) {
        console.error('❌ Hourly aggregation failed:', error.message);
        return;
      }
      
      console.log('✅ Hourly aggregation completed at', new Date().toISOString());
    } catch (err) {
      console.error('❌ Error in hourly aggregation:', err.message);
    }
  }, 60 * 60 * 1000); // Every 60 minutes
}

// ============================================================================
// SCHEDULED TASK 2: Daily Aggregation (every day at 1 AM)
// ============================================================================
async function scheduleDailyAggregation() {
  console.log('⏰ Daily Aggregation Scheduled (1 AM)');
  
  const checkSchedule = async () => {
    const now = new Date();
    const targetHour = 1; // 1 AM
    const targetMinute = 0;
    
    if (now.getHours() === targetHour && now.getMinutes() === targetMinute) {
      try {
        console.log('🔄 Running daily aggregation...');
        
        const { data, error } = await supabase.rpc('aggregate_to_daily');
        
        if (error) {
          console.error('❌ Daily aggregation failed:', error.message);
          return;
        }
        
        console.log('✅ Daily aggregation completed at', new Date().toISOString());
      } catch (err) {
        console.error('❌ Error in daily aggregation:', err.message);
      }
    }
  };
  
  // Check every minute
  setInterval(checkSchedule, 60 * 1000);
}

// ============================================================================
// SCHEDULED TASK 3: Cleanup Old Raw Data (every day at 2 AM)
// ============================================================================
async function scheduleCleanupRawData() {
  console.log('⏰ Raw Data Cleanup Scheduled (2 AM)');
  
  const checkSchedule = async () => {
    const now = new Date();
    const targetHour = 2; // 2 AM
    const targetMinute = 0;
    
    if (now.getHours() === targetHour && now.getMinutes() === targetMinute) {
      try {
        console.log('🧹 Running raw data cleanup...');
        
        const { data, error } = await supabase.rpc('delete_old_raw_data');
        
        if (error) {
          console.error('❌ Raw data cleanup failed:', error.message);
          return;
        }
        
        console.log('✅ Raw data cleanup completed at', new Date().toISOString());
      } catch (err) {
        console.error('❌ Error in raw data cleanup:', err.message);
      }
    }
  };
  
  // Check every minute
  setInterval(checkSchedule, 60 * 1000);
}

// ============================================================================
// SCHEDULED TASK 4: Cleanup Old Aggregated Data (every week at 3 AM)
// ============================================================================
async function scheduleCleanupAggregatedData() {
  console.log('⏰ Aggregated Data Cleanup Scheduled (3 AM every Sunday)');
  
  const checkSchedule = async () => {
    const now = new Date();
    const isWeekend = now.getDay() === 0; // Sunday
    const targetHour = 3; // 3 AM
    const targetMinute = 0;
    
    if (isWeekend && now.getHours() === targetHour && now.getMinutes() === targetMinute) {
      try {
        console.log('🧹 Running aggregated data cleanup...');
        
        const { data, error } = await supabase.rpc('delete_old_aggregated_data');
        
        if (error) {
          console.error('❌ Aggregated data cleanup failed:', error.message);
          return;
        }
        
        console.log('✅ Aggregated data cleanup completed at', new Date().toISOString());
      } catch (err) {
        console.error('❌ Error in aggregated data cleanup:', err.message);
      }
    }
  };
  
  // Check every minute
  setInterval(checkSchedule, 60 * 1000);
}

// ============================================================================
// MANUAL EXECUTION ENDPOINTS (untuk manual trigger)
// ============================================================================

// Tambah ke server.js Express app:
/*
// Manual aggregation endpoints
app.post('/admin/aggregate/hourly', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('aggregate_to_hourly');
    
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Hourly aggregation failed',
        error: error.message
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Hourly aggregation executed successfully',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Error executing hourly aggregation',
      error: err.message
    });
  }
});

app.post('/admin/aggregate/daily', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('aggregate_to_daily');
    
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Daily aggregation failed',
        error: error.message
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Daily aggregation executed successfully',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Error executing daily aggregation',
      error: err.message
    });
  }
});

app.post('/admin/cleanup/raw', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('delete_old_raw_data');
    
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Raw data cleanup failed',
        error: error.message
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Raw data cleanup executed successfully',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Error executing raw data cleanup',
      error: err.message
    });
  }
});

app.post('/admin/cleanup/aggregated', async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('delete_old_aggregated_data');
    
    if (error) {
      return res.status(400).json({
        success: false,
        message: 'Aggregated data cleanup failed',
        error: error.message
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Aggregated data cleanup executed successfully',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Error executing aggregated data cleanup',
      error: err.message
    });
  }
});
*/

// ============================================================================
// INIT FUNCTION: Start all scheduled tasks
// ============================================================================

async function initializeScheduledTasks() {
  console.log(`
╔════════════════════════════════════════╗
║  Scheduled Tasks Initializing 🕐       ║
║  ✅ Hourly Aggregation (every hour)   ║
║  ✅ Daily Aggregation (1 AM)          ║
║  ✅ Raw Data Cleanup (2 AM)           ║
║  ✅ Aggregated Data Cleanup (3 AM)    ║
╚════════════════════════════════════════╝
  `);
  
  // Start all scheduled tasks
  scheduleHourlyAggregation();
  scheduleDailyAggregation();
  scheduleCleanupRawData();
  scheduleCleanupAggregatedData();
  
  console.log('✅ All scheduled tasks initialized');
}

// ============================================================================
// EXPORT untuk integration ke server.js
// ============================================================================

module.exports = {
  initializeScheduledTasks,
  scheduleHourlyAggregation,
  scheduleDailyAggregation,
  scheduleCleanupRawData,
  scheduleCleanupAggregatedData
};

// ============================================================================
// USAGE IN server.js:
// ============================================================================
/*
// Di bagian initialization di server.js, tambahkan:

const { initializeScheduledTasks } = require('./scheduled-tasks');

// ... setelah server listen ...

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  
  // Initialize scheduled tasks
  initializeScheduledTasks();
});
*/

// ============================================================================
// SCHEDULE OVERVIEW:
// ============================================================================
/*
┌─────────────────────────────────────────────────────┐
│          SCHEDULED TASKS TIMELINE                   │
├─────────────────────────────────────────────────────┤
│ Every Hour:     ├─ Aggregate raw → hourly          │
│                 └─ Keep last 60 points in chart    │
│                                                     │
│ 1:00 AM Daily:  ├─ Aggregate hourly → daily        │
│                 └─ Prepare daily report             │
│                                                     │
│ 2:00 AM Daily:  ├─ Delete raw data > 7 days        │
│                 └─ Free up storage                  │
│                                                     │
│ 3:00 AM Sunday: ├─ Delete aggregated > 180/730 days│
│                 └─ Maintenance cleanup              │
└─────────────────────────────────────────────────────┘
*/