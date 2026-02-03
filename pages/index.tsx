import { useEffect, useState, useRef, useCallback } from 'react';
import Head from 'next/head';
import mqtt, { MqttClient } from 'mqtt';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';

interface SensorData {
  unit_id: number;
  cycle: number;
  setting_1: number;
  setting_2: number;
  setting_3: number;
  sensor_1: number;
  sensor_2: number;
  sensor_3: number;
  sensor_4: number;
  sensor_5: number;
  sensor_6: number;
  sensor_7: number; // Core Temperature
  sensor_8: number;
  sensor_9: number;
  sensor_10: number;
  sensor_11: number; // Fan Speed
  sensor_12: number; // Core Speed
  sensor_13: number;
  sensor_14: number;
  sensor_15: number;
  sensor_16: number;
  sensor_17: number;
  sensor_18: number;
  sensor_19: number;
  sensor_20: number;
  sensor_21: number;
  timestamp?: string;
}

interface ChartDataPoint {
  time: string;
  coreTemp: number;
  fanSpeed: number;
  coreSpeed: number;
  pressure: number;
}

interface AIAnalysis {
  root_cause: string;
  severity: string;
  recommendation: string;
  predicted_failure_mode: string;
  confidence: string;
}

const ANOMALY_THRESHOLD = 550; // Core temperature threshold
const MAX_DATA_POINTS = 50; // Keep last 50 readings in chart
const BATCH_SIZE = 10; // Batch 10 messages for analysis

// Get MQTT WebSocket URL from environment or use default
const MQTT_WS_URL = process.env.NEXT_PUBLIC_MQTT_WS_URL || 'ws://localhost:9001';
const MQTT_TOPIC = process.env.NEXT_PUBLIC_MQTT_TOPIC || 'factory/engine/telemetry';

export default function Home() {
  const [mounted, setMounted] = useState(false); // Fix hydration
  const [isConnected, setIsConnected] = useState(false);
  const [latestData, setLatestData] = useState<SensorData | null>(null);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [isAnomaly, setIsAnomaly] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [messageCount, setMessageCount] = useState(0);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [messageBatch, setMessageBatch] = useState<SensorData[]>([]); // Batch storage
  const [anomalyCount, setAnomalyCount] = useState(0); // Track anomalies

  const mqttClientRef = useRef<MqttClient | null>(null);
  const batchRef = useRef<SensorData[]>([]); // Use ref for real-time updates

  // Fix hydration - mark component as mounted
  useEffect(() => {
    setMounted(true);
  }, []);

  // Manual AI analysis function for batch processing
  const analyzeBatch = useCallback(async () => {
    if (batchRef.current.length === 0) {
      alert('No data to analyze. Wait for at least 10 messages.');
      return;
    }

    setIsAnalyzing(true);
    setAiAnalysis(null);

    try {
      // Calculate average and max values from batch
      const batchData = batchRef.current;
      const avgData: any = {};
      const maxData: any = {};
      
      // Calculate averages and max for all sensor fields
      Object.keys(batchData[0]).forEach(key => {
        if (typeof batchData[0][key as keyof SensorData] === 'number') {
          const values = batchData.map(d => d[key as keyof SensorData] as number);
          avgData[key] = values.reduce((a, b) => a + b, 0) / values.length;
          maxData[key] = Math.max(...values);
        }
      });

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sensor_data: {
            ...avgData,
            sensor_7_max: maxData.sensor_7,
            batch_size: batchData.length,
          },
          anomaly_type: 'batch_analysis',
          batch_info: {
            count: batchData.length,
            time_range: `${batchData[0].cycle} - ${batchData[batchData.length - 1].cycle}`,
          },
        }),
      });

      const result = await response.json();

      if (result.success && result.analysis) {
        setAiAnalysis(result.analysis);
      } else {
        console.error('AI Analysis failed:', result.error);
      }
    } catch (error) {
      console.error('Error calling AI analysis:', error);
      alert('Failed to analyze data. Check console for details.');
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  // Initialize MQTT connection
  useEffect(() => {
    console.log('🔌 Connecting to MQTT broker at:', MQTT_WS_URL);

    // Connect to MQTT broker via WebSocket
    const client = mqtt.connect(MQTT_WS_URL, {
      clientId: `nasa_dashboard_${Math.random().toString(16).slice(2, 8)}`,
      clean: true,
      reconnectPeriod: 1000,
    });

    client.on('connect', () => {
      console.log('✅ Connected to MQTT broker');
      setIsConnected(true);
      setConnectionError(null);

      // Subscribe to telemetry topic
      client.subscribe(MQTT_TOPIC, (err) => {
        if (err) {
          console.error('❌ Failed to subscribe:', err);
          setConnectionError('Failed to subscribe to telemetry topic');
        } else {
          console.log('📡 Subscribed to', MQTT_TOPIC);
        }
      });
    });

    client.on('message', (topic, message) => {
      try {
        const data: SensorData = JSON.parse(message.toString());
        
        // Update latest data
        setLatestData(data);
        setMessageCount((prev) => prev + 1);

        // Add to chart data
        const timestamp = new Date().toLocaleTimeString();
        const newPoint: ChartDataPoint = {
          time: timestamp,
          coreTemp: data.sensor_7,
          fanSpeed: data.sensor_11,
          coreSpeed: data.sensor_12,
          pressure: data.sensor_13,
        };

        setChartData((prevData) => {
          const updatedData = [...prevData, newPoint];
          // Keep only last MAX_DATA_POINTS
          return updatedData.slice(-MAX_DATA_POINTS);
        });

        // Check for anomaly
        const hasAnomaly = data.sensor_7 > ANOMALY_THRESHOLD;
        setIsAnomaly(hasAnomaly);
        
        if (hasAnomaly) {
          setAnomalyCount(prev => prev + 1);
        }

        // Add to batch for manual analysis
        batchRef.current.push(data);
        
        // Keep only last BATCH_SIZE messages
        if (batchRef.current.length > BATCH_SIZE) {
          batchRef.current.shift();
        }
        
        setMessageBatch([...batchRef.current]); // Update state for UI
      } catch (error) {
        console.error('Error parsing MQTT message:', error);
      }
    });

    client.on('error', (error) => {
      console.error('❌ MQTT Error:', error);
      setIsConnected(false);
      setConnectionError('Connection failed. Make sure Mosquitto is running on port 9001.');
    });

    client.on('disconnect', () => {
      console.log('🔌 Disconnected from MQTT broker');
      setIsConnected(false);
    });

    client.on('reconnect', () => {
      console.log('🔄 Reconnecting to MQTT broker...');
      setConnectionError(null);
    });

    mqttClientRef.current = client;

    // Cleanup on unmount
    return () => {
      if (mqttClientRef.current) {
        mqttClientRef.current.end();
      }
    };
  }, []);

  // Prevent hydration mismatch by not rendering until mounted
  if (!mounted) {
    return null;
  }

  return (
    <>
      <Head>
        <title>NASA Jet Engine Digital Twin</title>
        <meta name="description" content="Real-time Industrial Digital Twin" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.svg" />
      </Head>

      <main className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900/20 to-purple-900/20 text-white">
        {/* Header */}
        <header className="border-b border-gray-700/50 bg-gray-900/80 backdrop-blur-md shadow-lg sticky top-0 z-50">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg">
                  <span className="text-2xl">⚡</span>
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">
                    NASA Jet Engine Digital Twin
                  </h1>
                  <p className="text-gray-400 text-sm mt-0.5">Real-time Anomaly Detection & AI Analysis</p>
                </div>
              </div>
              <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto">
                <div className="flex items-center gap-2 bg-gray-800/50 px-3 py-2 rounded-lg flex-1 sm:flex-initial">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${
                      isConnected ? 'bg-green-500 animate-pulse shadow-lg shadow-green-500/50' : 'bg-red-500'
                    }`}
                  />
                  <span className="text-xs sm:text-sm text-gray-300">
                    {isConnected ? 'Live' : 'Offline'}
                  </span>
                </div>
                <div className="bg-gray-800/50 px-3 py-2 rounded-lg">
                  <span className="text-xs text-gray-400">Messages:</span>
                  <span className="ml-1.5 font-mono text-sm text-white font-semibold">{messageCount}</span>
                </div>
                <div className="bg-gray-800/50 px-3 py-2 rounded-lg">
                  <span className="text-xs text-gray-400">Batch:</span>
                  <span className="ml-1.5 font-mono text-sm text-white font-semibold">{messageBatch.length}/{BATCH_SIZE}</span>
                </div>
                {anomalyCount > 0 && (
                  <div className="bg-red-500/20 px-3 py-2 rounded-lg border border-red-500/50">
                    <span className="text-xs text-red-400">Anomalies:</span>
                    <span className="ml-1.5 font-mono text-sm text-red-300 font-semibold">{anomalyCount}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Connection Error Banner */}
          {connectionError && !isConnected && (
            <div className="bg-orange-500/20 border-2 border-orange-500 rounded-xl p-4 backdrop-blur-sm">
              <div className="flex items-start gap-3">
                <div className="text-2xl">⚠️</div>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-orange-400">Connection Issue</h3>
                  <p className="text-orange-300 text-sm mt-1">{connectionError}</p>
                  <p className="text-orange-200 text-xs mt-2">
                    Run: <code className="bg-gray-900/50 px-2 py-1 rounded">docker-compose up -d</code>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Anomaly Alert Banner */}
          {isAnomaly && latestData && (
            <div className="bg-red-500/20 border-2 border-red-500 rounded-xl p-4 sm:p-5 backdrop-blur-sm shadow-lg shadow-red-500/20">
              <div className="flex items-start gap-3">
                <div className="text-3xl sm:text-4xl">🔥</div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg sm:text-xl font-bold text-red-400">⚠️ ANOMALY DETECTED</h3>
                  <p className="text-red-300 text-sm sm:text-base mt-1">
                    Core Temperature: <span className="font-bold">{latestData.sensor_7.toFixed(2)}°R</span> exceeds threshold of {ANOMALY_THRESHOLD}°R
                  </p>
                  <p className="text-red-200 text-xs mt-2">Click "Get AI Analysis" button to analyze batch data</p>
                </div>
              </div>
            </div>
          )}

          {/* AI Analysis Control Panel */}
          <div className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-xl p-4 backdrop-blur-sm">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-white mb-1">Batch Analysis</h3>
                <p className="text-sm text-gray-400">
                  Collected <span className="text-purple-400 font-semibold">{messageBatch.length}</span> messages. 
                  {messageBatch.length >= BATCH_SIZE ? (
                    <span className="text-green-400 ml-1">✓ Ready for analysis</span>
                  ) : (
                    <span className="text-yellow-400 ml-1">Waiting for {BATCH_SIZE - messageBatch.length} more...</span>
                  )}
                </p>
              </div>
              <button
                onClick={analyzeBatch}
                disabled={isAnalyzing || messageBatch.length === 0}
                className={`px-6 py-3 rounded-lg font-semibold text-sm transition-all duration-200 flex items-center gap-2 whitespace-nowrap ${
                  isAnalyzing || messageBatch.length === 0
                    ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                    : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-lg hover:shadow-xl transform hover:scale-105'
                }`}
              >
                {isAnalyzing ? (
                  <>
                    <span className="inline-block animate-spin">🔄</span>
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <span>🤖</span>
                    <span>Get AI Analysis</span>
                    {messageBatch.length > 0 && (
                      <span className="ml-1 bg-white/20 px-2 py-0.5 rounded text-xs">({messageBatch.length})</span>
                    )}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            {/* Live Sensor Readings */}
            <div className="lg:col-span-2 space-y-4 sm:space-y-6">
              {/* Real-time Chart */}
              <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-gray-700/50 p-4 sm:p-6 shadow-xl">
                <h2 className="text-lg sm:text-xl font-semibold mb-4 flex items-center gap-2">
                  <span className="text-2xl">📊</span>
                  <span>Real-time Sensor Data</span>
                  {chartData.length > 0 && (
                    <span className="ml-auto text-xs text-gray-400 bg-gray-700/50 px-2 py-1 rounded">
                      {chartData.length} pts
                    </span>
                  )}
                </h2>
                <div className="w-full overflow-x-auto">
                  <ResponsiveContainer width="100%" height={280} minWidth={300}>
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#EF4444" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorFan" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.5} />
                      <XAxis
                        dataKey="time"
                        stroke="#9CA3AF"
                        tick={{ fill: '#9CA3AF', fontSize: 11 }}
                        tickMargin={8}
                      />
                      <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 11 }} width={60} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1F2937',
                          border: '1px solid #374151',
                          borderRadius: '8px',
                          fontSize: '13px',
                        }}
                        labelStyle={{ color: '#9CA3AF' }}
                      />
                      <Legend 
                        wrapperStyle={{ fontSize: '13px', paddingTop: '10px' }}
                        iconType="line"
                      />
                      <Area
                        type="monotone"
                        dataKey="coreTemp"
                        stroke="#EF4444"
                        strokeWidth={2}
                        fill="url(#colorTemp)"
                        name="Core Temp (°R)"
                      />
                      <Line
                        type="monotone"
                        dataKey="fanSpeed"
                        stroke="#3B82F6"
                        strokeWidth={2}
                        name="Fan Speed (rpm)"
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="coreSpeed"
                        stroke="#8B5CF6"
                        strokeWidth={2}
                        name="Core Speed (rpm)"
                        dot={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Current Readings Grid */}
              {latestData && (
                <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-gray-700/50 p-4 sm:p-6 shadow-xl">
                  <h2 className="text-lg sm:text-xl font-semibold mb-4 flex flex-wrap items-center gap-2">
                    <span className="text-2xl">⚡</span>
                    <span className="text-sm sm:text-base">Current Readings</span>
                    <span className="text-xs sm:text-sm text-gray-400 bg-gray-700/50 px-2 py-1 rounded">
                      Unit {latestData.unit_id} · Cycle {latestData.cycle}
                    </span>
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <MetricCard
                      label="Core Temp"
                      value={latestData.sensor_7.toFixed(2)}
                      unit="°R"
                      alert={latestData.sensor_7 > ANOMALY_THRESHOLD}
                    />
                    <MetricCard
                      label="Fan Speed"
                      value={latestData.sensor_11.toFixed(0)}
                      unit="rpm"
                    />
                    <MetricCard
                      label="Core Speed"
                      value={latestData.sensor_12.toFixed(0)}
                      unit="rpm"
                    />
                    <MetricCard
                      label="Pressure Ratio"
                      value={latestData.sensor_13.toFixed(2)}
                      unit="EPR"
                    />
                    <MetricCard
                      label="Fan Inlet Temp"
                      value={latestData.sensor_2.toFixed(2)}
                      unit="°R"
                    />
                    <MetricCard
                      label="HPC Outlet Temp"
                      value={latestData.sensor_4.toFixed(2)}
                      unit="°R"
                    />
                    <MetricCard
                      label="HPC Pressure"
                      value={latestData.sensor_14.toFixed(2)}
                      unit="psia"
                    />
                    <MetricCard
                      label="Fuel Flow Ratio"
                      value={latestData.sensor_15.toFixed(4)}
                      unit="pps/psia"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* AI Analysis Panel */}
            <div className="lg:col-span-1">
              <div className="bg-gradient-to-br from-purple-900/40 to-blue-900/40 backdrop-blur-sm rounded-xl border border-purple-500/50 p-4 sm:p-6 lg:sticky lg:top-24 shadow-xl shadow-purple-900/20">
                <h2 className="text-lg sm:text-xl font-semibold mb-4 flex items-center gap-2">
                  <span className="text-2xl">🤖</span>
                  <span>AI Analysis</span>
                  <span className="ml-auto text-xs text-purple-300 bg-purple-500/20 px-2 py-1 rounded">Groq</span>
                </h2>

                {!isConnected && (
                  <div className="text-gray-400 text-center py-8 sm:py-12">
                    <div className="text-4xl sm:text-5xl mb-3 animate-pulse">🔌</div>
                    <p className="text-sm sm:text-base">Waiting for connection...</p>
                    <div className="mt-4 w-full bg-gray-700 rounded-full h-1.5">
                      <div className="bg-purple-500 h-1.5 rounded-full animate-pulse" style={{width: '40%'}}></div>
                    </div>
                  </div>
                )}

                {isConnected && !isAnomaly && !aiAnalysis && (
                  <div className="text-gray-400 text-center py-8 sm:py-12">
                    <div className="text-4xl sm:text-5xl mb-3">✅</div>
                    <p className="font-semibold text-green-400 text-sm sm:text-base">All Systems Nominal</p>
                    <p className="text-xs sm:text-sm mt-2">Monitoring for anomalies...</p>
                    <div className="mt-6 flex items-center justify-center gap-1">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-ping"></div>
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-ping" style={{animationDelay: '0.2s'}}></div>
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-ping" style={{animationDelay: '0.4s'}}></div>
                    </div>
                  </div>
                )}

                {isAnalyzing && (
                  <div className="text-center py-8 sm:py-12">
                    <div className="text-4xl sm:text-5xl mb-3">
                      <span className="inline-block animate-spin">🔄</span>
                    </div>
                    <p className="text-purple-300 font-semibold text-sm sm:text-base">Analyzing with Llama 3...</p>
                    <div className="mt-4 w-full bg-gray-700 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-gradient-to-r from-purple-500 to-blue-500 h-1.5 rounded-full animate-pulse"></div>
                    </div>
                  </div>
                )}

                {aiAnalysis && (
                  <div className="space-y-4 animate-fadeIn">
                    <div>
                      <h3 className="text-xs font-semibold text-purple-300 mb-2 uppercase tracking-wider">Severity</h3>
                      <div
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold shadow-lg ${
                          aiAnalysis.severity === 'Critical'
                            ? 'bg-red-500/20 text-red-300 border border-red-500/50'
                            : aiAnalysis.severity === 'High'
                            ? 'bg-orange-500/20 text-orange-300 border border-orange-500/50'
                            : 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/50'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-current animate-pulse"></span>
                        {aiAnalysis.severity}
                      </div>
                    </div>

                    <div className="bg-gray-900/30 rounded-lg p-3 border border-gray-700/50">
                      <h3 className="text-xs font-semibold text-purple-300 mb-2 uppercase tracking-wider flex items-center gap-1">
                        <span>🔍</span> Root Cause
                      </h3>
                      <p className="text-white text-sm leading-relaxed">{aiAnalysis.root_cause}</p>
                    </div>

                    <div className="bg-gray-900/30 rounded-lg p-3 border border-gray-700/50">
                      <h3 className="text-xs font-semibold text-purple-300 mb-2 uppercase tracking-wider flex items-center gap-1">
                        <span>⚙️</span> Failure Mode
                      </h3>
                      <p className="text-white text-sm leading-relaxed">
                        {aiAnalysis.predicted_failure_mode}
                      </p>
                    </div>

                    <div className="bg-gradient-to-br from-yellow-500/10 to-orange-500/10 rounded-lg p-3 border-2 border-yellow-500/30">
                      <h3 className="text-xs font-semibold text-yellow-300 mb-2 uppercase tracking-wider flex items-center gap-1">
                        <span>⚠️</span> Immediate Actions
                      </h3>
                      <p className="text-white text-sm leading-relaxed font-medium">
                        {aiAnalysis.recommendation}
                      </p>
                    </div>

                    <div className="flex items-center justify-between bg-gray-900/30 rounded-lg p-3 border border-gray-700/50">
                      <span className="text-xs font-semibold text-purple-300 uppercase tracking-wider">Confidence</span>
                      <span className="text-gray-300 text-sm font-semibold">{aiAnalysis.confidence}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

// Reusable Metric Card Component
function MetricCard({
  label,
  value,
  unit,
  alert = false,
}: {
  label: string;
  value: string;
  unit: string;
  alert?: boolean;
}) {
  return (
    <div
      className={`p-3 sm:p-4 rounded-xl transition-all duration-300 ${
        alert
          ? 'bg-red-500/20 border-2 border-red-500 animate-pulse shadow-lg shadow-red-500/20'
          : 'bg-gray-700/50 border border-gray-600 hover:bg-gray-700/70 hover:border-gray-500'
      }`}
    >
      <div className="text-xs text-gray-400 mb-1 font-medium uppercase tracking-wide">{label}</div>
      <div className="flex items-baseline gap-1">
        <div className={`text-xl sm:text-2xl font-bold tabular-nums ${alert ? 'text-red-400' : 'text-white'}`}>
          {value}
        </div>
        <div className="text-xs sm:text-sm text-gray-400">{unit}</div>
      </div>
      {alert && (
        <div className="mt-2 text-xs text-red-300 font-semibold">⚠️ CRITICAL</div>
      )}
    </div>
  );
}
