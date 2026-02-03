# Real-time Industrial Digital Twin

A real-time monitoring system for NASA Jet Engine sensor data using Next.js, InfluxDB, and Groq AI for anomaly detection and root cause analysis.

![alt text](image.png)

## 🏗️ Architecture

- **Infrastructure**: Docker Compose (InfluxDB v2 + Mosquitto MQTT with WebSockets)
- **Edge Simulator**: Node.js script streaming NASA dataset to InfluxDB and MQTT
- **Web App**: Next.js (Pages Router) with real-time charts and AI-powered analysis
- **AI Engine**: Groq (Llama 3) for instant anomaly root cause analysis

## 🚀 Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ and npm/yarn
- NASA Turbofan Engine Degradation Dataset (`train_FD001.txt`)

### Step 1: Download NASA Dataset

Download `train_FD001.txt` from the [NASA Turbofan Dataset](https://ti.arc.nasa.gov/tech/dash/groups/pcoe/prognostic-data-repository/) and place it in the `simulator/` directory.

### Step 2: Start Infrastructure

```bash
# Start InfluxDB and Mosquitto
docker-compose up -d

# Verify services are running
docker-compose ps
```

InfluxDB will be available at `http://localhost:8086` with:
- Username: `admin`
- Password: `adminpassword`
- Organization: `nasa`
- Bucket: `jet_engine`
- Token: `my-super-secret-auth-token`

### Step 3: Run the Simulator

```bash
cd simulator
npm install
npm start
```

The simulator will:
- Read data from `train_FD001.txt`
- Write sensor data to InfluxDB
- Publish data to MQTT topic `factory/engine/telemetry` (WebSocket port 9001)
- Detect anomalies when Core Temperature (sensor_7) > 550

### Step 4: Run the Next.js Web App

```bash
# Install dependencies
npm install

# Add your Groq API key to .env.local
echo "GROQ_API_KEY=your_api_key_here" > .env.local

# Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the real-time dashboard.

## 📊 Features

- **Real-time Visualization**: Live charts showing sensor readings updated via MQTT WebSockets
- **Anomaly Detection**: Frontend automatically detects when Core Temperature exceeds 550°C
- **AI Analysis**: Groq AI (Llama 3) provides instant root cause analysis and recommendations
- **Time-series Database**: InfluxDB stores all historical sensor data for analysis

## 🛠️ Technology Stack

- **Frontend**: Next.js (Pages Router), TypeScript, TailwindCSS, Recharts
- **Backend**: Next.js API Routes with Groq SDK
- **Database**: InfluxDB v2
- **Message Broker**: Eclipse Mosquitto (MQTT + WebSockets)
- **AI**: Groq (Llama 3.1 70B)

## 📁 Project Structure

```
nasa-sensor/
├── docker-compose.yml       # Infrastructure setup
├── mosquitto.conf           # MQTT WebSocket configuration
├── simulator/               # Edge data simulator
│   ├── index.js
│   ├── package.json
│   └── train_FD001.txt     # NASA dataset (not included)
├── pages/
│   ├── api/
│   │   └── analyze.ts      # Groq AI API route
│   └── index.tsx            # Main dashboard
└── README.md
```

## 🔧 Configuration

### InfluxDB Credentials

Edit `docker-compose.yml` to change default credentials:

```yaml
environment:
  - DOCKER_INFLUXDB_INIT_USERNAME=admin
  - DOCKER_INFLUXDB_INIT_PASSWORD=adminpassword
  - DOCKER_INFLUXDB_INIT_ADMIN_TOKEN=my-super-secret-auth-token
```

### Groq API Key

Create a `.env.local` file in the project root:

```bash
GROQ_API_KEY=your_groq_api_key_here
```

Get your API key from [Groq Console](https://console.groq.com/).

## 📝 License

MIT
