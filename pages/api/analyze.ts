import type { NextApiRequest, NextApiResponse } from 'next';
import Groq from 'groq-sdk';

// Initialize Groq client
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY || '',
});

interface SensorData {
  unit_id: number;
  cycle: number;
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
  sensor_11: number;
  sensor_12: number;
  sensor_13: number;
  sensor_14: number;
  sensor_15: number;
  sensor_16: number;
  sensor_17: number;
  sensor_18: number;
  sensor_19: number;
  sensor_20: number;
  sensor_21: number;
  setting_1: number;
  setting_2: number;
  setting_3: number;
}

interface AnalyzeRequest {
  sensor_data: SensorData;
  anomaly_type?: string;
}

interface AnalyzeResponse {
  success: boolean;
  analysis?: {
    root_cause: string;
    severity: string;
    recommendation: string;
    predicted_failure_mode: string;
    confidence: string;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<AnalyzeResponse>
) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed. Use POST.',
    });
  }

  try {
    const { sensor_data, anomaly_type = 'temperature_spike' }: AnalyzeRequest = req.body;

    // Validate required data
    if (!sensor_data) {
      return res.status(400).json({
        success: false,
        error: 'Missing sensor_data in request body',
      });
    }

    // Check if Groq API key is configured
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        success: false,
        error: 'GROQ_API_KEY not configured',
      });
    }

    // Create a detailed system prompt for the Industrial Maintenance Expert
    const systemPrompt = `You are an expert Industrial Maintenance AI for jet engine diagnostics. 
Your role is to analyze sensor data from NASA's Turbofan Engine dataset and provide actionable insights.

Key Sensor Mappings:
- sensor_2: Total temperature at fan inlet (°R)
- sensor_3: Total temperature at LPC outlet (°R)
- sensor_4: Total temperature at HPC outlet (°R)
- sensor_7: Total temperature at LPT outlet (°R) - CORE TEMPERATURE
- sensor_11: Physical fan speed (rpm)
- sensor_12: Physical core speed (rpm)
- sensor_13: Engine pressure ratio (EPR)
- sensor_14: Static pressure at HPC outlet (psia)
- sensor_15: Ratio of fuel flow to pressure (pps/psia)

Analyze the provided sensor readings and identify:
1. Root cause of the anomaly
2. Severity level (Critical/High/Medium/Low)
3. Immediate corrective actions
4. Predicted failure mode
5. Confidence level of your analysis

Provide concise, actionable recommendations suitable for real-time industrial operations.`;

    // Create user prompt with sensor data
    const userPrompt = `ANOMALY DETECTED: ${anomaly_type}

Current Sensor Readings for Engine Unit ${sensor_data.unit_id} (Cycle ${sensor_data.cycle}):

TEMPERATURE SENSORS:
- Sensor 2 (Fan Inlet Temp): ${sensor_data.sensor_2.toFixed(2)} °R
- Sensor 3 (LPC Outlet Temp): ${sensor_data.sensor_3.toFixed(2)} °R
- Sensor 4 (HPC Outlet Temp): ${sensor_data.sensor_4.toFixed(2)} °R
- Sensor 7 (LPT Outlet/Core Temp): ${sensor_data.sensor_7.toFixed(2)} °R ⚠️ CRITICAL
- Sensor 9: ${sensor_data.sensor_9.toFixed(2)} °R

PERFORMANCE SENSORS:
- Sensor 11 (Physical Fan Speed): ${sensor_data.sensor_11.toFixed(2)} rpm
- Sensor 12 (Physical Core Speed): ${sensor_data.sensor_12.toFixed(2)} rpm
- Sensor 13 (Engine Pressure Ratio): ${sensor_data.sensor_13.toFixed(2)}
- Sensor 14 (HPC Outlet Pressure): ${sensor_data.sensor_14.toFixed(2)} psia
- Sensor 15 (Fuel Flow Ratio): ${sensor_data.sensor_15.toFixed(4)}

OPERATIONAL SETTINGS:
- Setting 1: ${sensor_data.setting_1.toFixed(2)}
- Setting 2: ${sensor_data.setting_2.toFixed(4)}
- Setting 3: ${sensor_data.setting_3.toFixed(2)}

Analyze this data and provide:
1. **Root Cause**: What is causing this anomaly?
2. **Severity**: Critical/High/Medium/Low
3. **Immediate Actions**: What should the operator do RIGHT NOW?
4. **Failure Mode**: What component is likely degrading?
5. **Confidence**: How confident are you in this assessment?

Format your response as JSON with these exact keys: root_cause, severity, recommendation, predicted_failure_mode, confidence`;

    // Get model name from environment or use default
    const modelName = process.env.GROQ_MODEL_NAME || 'llama-3.1-70b-versatile';

    // Call Groq API
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: userPrompt,
        },
      ],
      model: modelName,
      temperature: 0.3, // Lower temperature for more consistent technical analysis
      max_tokens: 1024,
      top_p: 0.9,
    });

    // Extract the AI response
    const aiResponse = chatCompletion.choices[0]?.message?.content || '';

    // Try to parse JSON response, otherwise structure it
    let analysis;
    try {
      // Try to extract JSON if the model wrapped it in markdown
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[0]);
      } else {
        // Fallback: structure the text response
        analysis = {
          root_cause: extractSection(aiResponse, 'root cause'),
          severity: extractSection(aiResponse, 'severity'),
          recommendation: extractSection(aiResponse, 'immediate actions|recommendation'),
          predicted_failure_mode: extractSection(aiResponse, 'failure mode'),
          confidence: extractSection(aiResponse, 'confidence'),
        };
      }
    } catch (parseError) {
      // If parsing fails, return raw response in a structured format
      analysis = {
        root_cause: aiResponse,
        severity: 'High',
        recommendation: 'Review detailed analysis and consult maintenance team',
        predicted_failure_mode: 'Thermal degradation detected',
        confidence: 'Medium',
      };
    }

    return res.status(200).json({
      success: true,
      analysis,
    });
  } catch (error: any) {
    console.error('Error in AI analysis:', error);
    
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to analyze sensor data',
    });
  }
}

/**
 * Helper function to extract sections from text response
 */
function extractSection(text: string, sectionPattern: string): string {
  const regex = new RegExp(`(?:${sectionPattern})[:\\s]*([^\\n]+(?:\\n(?!\\*\\*)[^\\n]+)*)`, 'i');
  const match = text.match(regex);
  return match ? match[1].trim() : 'N/A';
}
