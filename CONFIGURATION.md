# 🔧 Configuration Guide

All configuration is centralized in the `.env.local` file at the project root.

## Environment Variables

### 🤖 Groq AI Configuration
```bash
# Your Groq API key (required for AI analysis)
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# AI model to use (optional, defaults to llama-3.1-70b-versatile)
GROQ_MODEL_NAME=llama-3.1-70b-versatile
```

**Available Models:**
- `llama-3.1-70b-versatile` (recommended - balanced speed/accuracy)
- `llama-3.1-8b-instant` (faster, less detailed)
- `mixtral-8x7b-32768` (alternative)

### 📡 MQTT Configuration
```bash
# Frontend WebSocket connection (browser)
NEXT_PUBLIC_MQTT_WS_URL=ws://localhost:9001
NEXT_PUBLIC_MQTT_TOPIC=factory/engine/telemetry

# Backend/Simulator connection
MQTT_BROKER=mqtt://localhost:1883
MQTT_TOPIC=factory/engine/telemetry
```

**Note:** Variables prefixed with `NEXT_PUBLIC_` are accessible in the browser.

### 💾 InfluxDB Configuration
```bash
INFLUX_URL=http://localhost:8086
INFLUX_TOKEN=my-super-secret-auth-token
INFLUX_ORG=nasa
INFLUX_BUCKET=jet_engine
```

### ⚙️ Simulator Configuration
```bash
# Data streaming interval in milliseconds
SIMULATOR_INTERVAL_MS=1000
```

## Configuration Files

### 📝 `.env.local` (Main Configuration)
Located at project root. Copy from `.env.example`:
```bash
cp .env.example .env.local
```

Then edit with your actual values.

### 🐳 `docker-compose.yml` (Infrastructure)
Pre-configured for:
- InfluxDB v2 on port 8086
- Mosquitto MQTT on ports 1883 (standard) and 9001 (WebSocket)

### 📮 `mosquitto.conf` (MQTT Broker)
Configured for:
- Anonymous connections (no auth required)
- WebSocket support on port 9001
- Standard MQTT on port 1883

## Security Recommendations

### For Development
- ✅ Use `.env.local` (automatically ignored by git)
- ✅ Keep default passwords for local development

### For Production
1. **Change InfluxDB credentials** in `docker-compose.yml`:
   ```yaml
   DOCKER_INFLUXDB_INIT_PASSWORD=your_secure_password
   DOCKER_INFLUXDB_INIT_ADMIN_TOKEN=your_secure_token
   ```

2. **Enable MQTT authentication** in `mosquitto.conf`:
   ```conf
   allow_anonymous false
   password_file /mosquitto/config/password.txt
   ```

3. **Use environment-specific files**:
   - `.env.local` - development
   - `.env.production` - production

4. **Secure API keys**:
   - Never commit `.env.local` to version control
   - Use secrets management in production (AWS Secrets Manager, Azure Key Vault, etc.)

## Troubleshooting

### MQTT Connection Issues
If you see "Connection failed" in the dashboard:

1. **Check Docker services:**
   ```bash
   docker-compose ps
   ```

2. **Check Mosquitto logs:**
   ```bash
   docker-compose logs mosquitto
   ```

3. **Verify WebSocket port:**
   ```bash
   lsof -i :9001  # Should show mosquitto
   ```

### Groq API Issues
If AI analysis fails:

1. **Verify API key:**
   ```bash
   grep GROQ_API_KEY .env.local
   ```

2. **Test API key:**
   ```bash
   curl https://api.groq.com/openai/v1/models \
     -H "Authorization: Bearer $GROQ_API_KEY"
   ```

3. **Check model name spelling** in `.env.local`

### InfluxDB Issues
If simulator can't write data:

1. **Verify InfluxDB is running:**
   ```bash
   curl http://localhost:8086/health
   ```

2. **Check token in `.env.local` matches `docker-compose.yml`**

3. **View simulator logs:**
   ```bash
   cd simulator && npm start
   ```

## Port Reference

| Service | Port | Protocol | Purpose |
|---------|------|----------|---------|
| Next.js | 3000 | HTTP | Web dashboard |
| InfluxDB | 8086 | HTTP | Time-series database API |
| Mosquitto | 1883 | MQTT | Standard MQTT broker |
| Mosquitto | 9001 | WebSocket | Browser MQTT connection |

## Configuration Priority

Environment variables are loaded in this order (later overrides earlier):

1. System environment variables
2. `.env.local` file
3. Hard-coded defaults in code

Example:
```javascript
// Frontend (pages/index.tsx)
const MQTT_WS_URL = process.env.NEXT_PUBLIC_MQTT_WS_URL || 'ws://localhost:9001';

// Backend (simulator/index.js)
const MQTT_BROKER = process.env.MQTT_BROKER || 'mqtt://localhost:1883';
```
