/**
 * NASA Jet Engine Data Simulator
 * Streams sensor data from train_FD001.txt to InfluxDB and MQTT
 */

const fs = require('fs');
const path = require('path');
const mqtt = require('mqtt');
const { InfluxDB, Point } = require('@influxdata/influxdb-client');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });

// InfluxDB Configuration (from environment or defaults)
const INFLUX_URL = process.env.INFLUX_URL || 'http://localhost:8086';
const INFLUX_TOKEN = process.env.INFLUX_TOKEN || 'my-super-secret-auth-token';
const INFLUX_ORG = process.env.INFLUX_ORG || 'nasa';
const INFLUX_BUCKET = process.env.INFLUX_BUCKET || 'jet_engine';

// MQTT Configuration (from environment or defaults)
const MQTT_BROKER = process.env.MQTT_BROKER || 'mqtt://localhost:1883';
const MQTT_TOPIC = process.env.MQTT_TOPIC || 'factory/engine/telemetry';

// Simulator Configuration
const DATA_FILE = path.join(__dirname, 'train_FD001.txt');
const INTERVAL_MS = parseInt(process.env.SIMULATOR_INTERVAL_MS || '1000', 10); // Send data every 1 second

// Initialize InfluxDB Client
const influxDB = new InfluxDB({ url: INFLUX_URL, token: INFLUX_TOKEN });
const writeApi = influxDB.getWriteApi(INFLUX_ORG, INFLUX_BUCKET);
writeApi.useDefaultTags({ location: 'factory_1' });

// Initialize MQTT Client
const mqttClient = mqtt.connect(MQTT_BROKER);

mqttClient.on('connect', () => {
  console.log('✅ Connected to MQTT Broker');
});

mqttClient.on('error', (error) => {
  console.error('❌ MQTT Connection Error:', error);
});

/**
 * Parse NASA Dataset Line
 * Format: unit_id cycle setting1 setting2 setting3 sensor1 sensor2 ... sensor21
 */
function parseLine(line) {
  const values = line.trim().split(/\s+/).map(Number);
  
  if (values.length < 26) {
    return null;
  }

  return {
    unit_id: values[0],
    cycle: values[1],
    setting_1: values[2],
    setting_2: values[3],
    setting_3: values[4],
    sensor_1: values[5],
    sensor_2: values[6],
    sensor_3: values[7],
    sensor_4: values[8],
    sensor_5: values[9],
    sensor_6: values[10],
    sensor_7: values[11],  // Core Temperature (Critical)
    sensor_8: values[12],
    sensor_9: values[13],
    sensor_10: values[14],
    sensor_11: values[15],
    sensor_12: values[16],
    sensor_13: values[17],
    sensor_14: values[18],
    sensor_15: values[19],
    sensor_16: values[20],
    sensor_17: values[21],
    sensor_18: values[22],
    sensor_19: values[23],
    sensor_20: values[24],
    sensor_21: values[25]
  };
}

/**
 * Write data to InfluxDB
 */
function writeToInfluxDB(data) {
  const point = new Point('engine_telemetry')
    .tag('unit_id', data.unit_id.toString())
    .intField('cycle', data.cycle)
    .floatField('setting_1', data.setting_1)
    .floatField('setting_2', data.setting_2)
    .floatField('setting_3', data.setting_3)
    .floatField('sensor_1', data.sensor_1)
    .floatField('sensor_2', data.sensor_2)
    .floatField('sensor_3', data.sensor_3)
    .floatField('sensor_4', data.sensor_4)
    .floatField('sensor_5', data.sensor_5)
    .floatField('sensor_6', data.sensor_6)
    .floatField('sensor_7', data.sensor_7)  // Core Temperature
    .floatField('sensor_8', data.sensor_8)
    .floatField('sensor_9', data.sensor_9)
    .floatField('sensor_10', data.sensor_10)
    .floatField('sensor_11', data.sensor_11)
    .floatField('sensor_12', data.sensor_12)
    .floatField('sensor_13', data.sensor_13)
    .floatField('sensor_14', data.sensor_14)
    .floatField('sensor_15', data.sensor_15)
    .floatField('sensor_16', data.sensor_16)
    .floatField('sensor_17', data.sensor_17)
    .floatField('sensor_18', data.sensor_18)
    .floatField('sensor_19', data.sensor_19)
    .floatField('sensor_20', data.sensor_20)
    .floatField('sensor_21', data.sensor_21);

  writeApi.writePoint(point);
}

/**
 * Publish data to MQTT
 */
function publishToMQTT(data) {
  const payload = JSON.stringify({
    ...data,
    timestamp: new Date().toISOString()
  });

  mqttClient.publish(MQTT_TOPIC, payload, { qos: 0 }, (error) => {
    if (error) {
      console.error('❌ MQTT Publish Error:', error);
    }
  });
}

/**
 * Start the simulator
 */
async function startSimulator() {
  console.log('🚀 NASA Jet Engine Simulator Starting...');
  console.log(`📁 Reading data from: ${DATA_FILE}`);

  // Check if data file exists
  if (!fs.existsSync(DATA_FILE)) {
    console.error(`❌ Error: Data file not found at ${DATA_FILE}`);
    console.log('📥 Please download train_FD001.txt from NASA Turbofan dataset:');
    console.log('   https://ti.arc.nasa.gov/tech/dash/groups/pcoe/prognostic-data-repository/');
    process.exit(1);
  }

  // Read all lines from the data file
  const fileContent = fs.readFileSync(DATA_FILE, 'utf8');
  const lines = fileContent.split('\n').filter(line => line.trim().length > 0);

  console.log(`📊 Loaded ${lines.length} data points`);
  console.log('⚡ Starting real-time streaming...\n');

  let index = 0;

  // Stream data at regular intervals
  const intervalId = setInterval(() => {
    if (index >= lines.length) {
      console.log('✅ All data streamed. Restarting from beginning...\n');
      index = 0;
    }

    const data = parseLine(lines[index]);
    
    if (data) {
      // Write to InfluxDB
      writeToInfluxDB(data);

      // Publish to MQTT
      publishToMQTT(data);

      // Log critical sensor readings
      const isAnomaly = data.sensor_7 > 550;
      const statusIcon = isAnomaly ? '🔥' : '✅';
      
      console.log(
        `${statusIcon} Unit ${data.unit_id} | Cycle ${data.cycle} | ` +
        `Core Temp: ${data.sensor_7.toFixed(2)} | ` +
        `Sensor 2: ${data.sensor_2.toFixed(2)} | ` +
        `Sensor 4: ${data.sensor_4.toFixed(2)}`
      );

      if (isAnomaly) {
        console.log('   ⚠️  ANOMALY DETECTED: Core temperature exceeds threshold!');
      }
    }

    index++;
  }, INTERVAL_MS);

  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\n\n🛑 Shutting down simulator...');
    clearInterval(intervalId);
    
    try {
      await writeApi.close();
      console.log('✅ InfluxDB connection closed');
    } catch (error) {
      console.error('❌ Error closing InfluxDB:', error);
    }

    mqttClient.end(() => {
      console.log('✅ MQTT connection closed');
      process.exit(0);
    });
  });
}

// Start the simulator
startSimulator().catch(error => {
  console.error('❌ Fatal Error:', error);
  process.exit(1);
});
