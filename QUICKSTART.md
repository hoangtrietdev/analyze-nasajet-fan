# 🚀 NASA Jet Engine Digital Twin - Quick Start Guide

## ✅ Current Status

Your Next.js application is **LIVE** at: **http://localhost:3000**

## 📋 Project Structure (Standard Next.js)

```
nasa-sensor/
├── public/                    # Static assets
│   └── favicon.svg           # Custom favicon
├── pages/                    # Next.js Pages Router
│   ├── _app.tsx             # App wrapper (global styles)
│   ├── _document.tsx        # HTML document (SEO)
│   ├── index.tsx            # Main dashboard 🎨
│   └── api/                 # API Routes
│       └── analyze.ts       # Groq AI endpoint
├── styles/                  # Global styles
│   └── globals.css          # TailwindCSS + custom styles
├── simulator/               # Data simulator
│   ├── index.js            # MQTT publisher
│   ├── package.json
│   └── train_FD001.txt     # NASA dataset (3.4MB)
├── dataset/                # Downloaded datasets
│   └── CMaps/              # All NASA turbofan data
├── docker-compose.yml      # Infrastructure setup
├── mosquitto.conf          # MQTT WebSocket config
├── .env.local             # Environment variables
├── package.json           # Next.js dependencies
├── tsconfig.json          # TypeScript config
├── tailwind.config.js     # TailwindCSS config
└── next.config.js         # Next.js config

```

## 🎯 Next Steps to Test

### 1. **Add Your Groq API Key** (Required for AI Analysis)

Edit `.env.local`:
```bash
GROQ_API_KEY=your_actual_groq_api_key_here
```

Get your free API key: https://console.groq.com/

### 2. **Start Docker Infrastructure** (Required for Data)

```bash
# Start InfluxDB and Mosquitto MQTT
docker-compose up -d

# Verify services are running
docker-compose ps
```

### 3. **Start the Data Simulator**

```bash
# In a new terminal
cd simulator
npm install
npm start
```

The simulator will:
- ✅ Stream NASA sensor data to InfluxDB
- ✅ Publish to MQTT (WebSocket on port 9001)
- ✅ Detect anomalies when Core Temp > 550°R

### 4. **View the Dashboard**

Open: **http://localhost:3000**

You should see:
- 📊 Real-time chart updating every second
- ⚡ Live sensor metrics
- 🤖 AI analysis when anomalies are detected

## 🎨 UI Improvements Made

### ✨ Responsive Design
- ✅ Mobile-first layout (works on phones, tablets, desktops)
- ✅ Flexible grid system (1 column mobile → 3 columns desktop)
- ✅ Touch-friendly button sizes
- ✅ Optimized text sizes for all screens

### 🎭 Enhanced User Experience
- ✅ Gradient backgrounds with smooth animations
- ✅ Pulse effects on critical alerts
- ✅ Loading states with progress indicators
- ✅ Connection status with visual feedback
- ✅ Sticky header for easy navigation
- ✅ Custom scrollbars
- ✅ Area charts with gradient fills
- ✅ Hover effects on metric cards
- ✅ Error handling banners
- ✅ Smooth fade-in animations

### 🏗️ Standard Next.js Structure
- ✅ `pages/_document.tsx` for SEO and HTML customization
- ✅ `public/` folder for static assets
- ✅ Proper TypeScript configuration
- ✅ TailwindCSS with custom utilities
- ✅ Environment variable setup
- ✅ API routes in `pages/api/`

## 🐛 Troubleshooting

### Docker Not Running?
```bash
# Start Docker Desktop first, then:
docker-compose up -d
```

### Can't Connect to MQTT?
- Make sure Mosquitto is running: `docker-compose ps`
- Check port 9001 is not in use: `lsof -i :9001`

### No Data Showing?
- Start the simulator: `cd simulator && npm start`
- Check browser console for MQTT connection status

### AI Analysis Not Working?
- Add your Groq API key to `.env.local`
- Restart Next.js: `npm run dev`

## 📱 Responsive Breakpoints

- **Mobile**: < 640px (sm)
- **Tablet**: 640px - 1024px (md/lg)
- **Desktop**: > 1024px (lg/xl)

## 🎨 Color Scheme

- **Primary**: Blue (#3B82F6)
- **Secondary**: Purple (#8B5CF6)
- **Danger**: Red (#EF4444)
- **Success**: Green (#10B981)
- **Warning**: Orange (#F59E0B)

## 📊 Features

1. **Real-time Data Streaming** via MQTT WebSockets
2. **Live Chart** with 50-point rolling window
3. **8 Key Metrics** with alert highlighting
4. **AI-Powered Analysis** using Groq (Llama 3.1 70B)
5. **Anomaly Detection** with debounced API calls
6. **Responsive UI** for all devices
7. **Dark Mode** optimized design

Enjoy your Industrial Digital Twin! 🚀
