import { GoogleGenAI, Type, Schema } from "@google/genai";
import { AppConfig, ProspectCard, EvaluationResult, TranscriptItem } from "../types";
import { MODEL_ID_FLASH } from "../constants";

// Helper to get fresh instance with key
const getAi = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateProspect = async (config: AppConfig): Promise<ProspectCard> => {
  const ai = getAi();
  
  const prompt = `
    Generate a realistic sales prospect based on these parameters:
    Market: ${config.market}
    Type: ${config.prospectType || 'Inbound'}
    Awareness: ${config.awarenessLevel || 'Warm'}
    Temperament: ${config.temperament || 'Skeptical'}
    Complexity: ${config.complexity || 'Medium'}
    Constraint: ${config.primaryConstraint || 'Money'}
    
    Return a JSON object with name, title, context (why they are here), personality (acting instructions), objections (list of 3 specific objections), goal, and pain.
  `;

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      title: { type: Type.STRING },
      context: { type: Type.STRING },
      personality: { type: Type.STRING },
      objections: { type: Type.ARRAY, items: { type: Type.STRING } },
      goal: { type: Type.STRING },
      pain: { type: Type.STRING },
    },
    required: ['name', 'title', 'context', 'personality', 'objections', 'goal', 'pain']
  };

  const response = await ai.models.generateContent({
    model: MODEL_ID_FLASH,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: schema
    }
  });

  if (!response.text) throw new Error("Failed to generate prospect");
  return JSON.parse(response.text) as ProspectCard;
};

export const parseCustomProspect = async (details: string): Promise<ProspectCard> => {
  const ai = getAi();
  const prompt = `
    Extract a structured prospect card from this description: "${details}".
    Infer missing details to make a complete persona.
  `;

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      title: { type: Type.STRING },
      context: { type: Type.STRING },
      personality: { type: Type.STRING },
      objections: { type: Type.ARRAY, items: { type: Type.STRING } },
      goal: { type: Type.STRING },
      pain: { type: Type.STRING },
    },
    required: ['name', 'title', 'context', 'personality', 'objections', 'goal', 'pain']
  };

  const response = await ai.models.generateContent({
    model: MODEL_ID_FLASH,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: schema
    }
  });

  if (!response.text) throw new Error("Failed to parse prospect");
  return JSON.parse(response.text) as ProspectCard;
};

export const generateEvaluation = async (
  config: AppConfig, 
  prospect: ProspectCard, 
  transcript: TranscriptItem[]
): Promise<EvaluationResult> => {
  const ai = getAi();
  
  // Convert transcript to string
  const transcriptText = transcript.map(t => `${t.role.toUpperCase()}: ${t.text}`).join('\n');

  const prompt = `
    Analyze this sales roleplay session.
    
    CONTEXT:
    Role: ${config.role}
    Focus: ${config.focus}
    Prospect: ${prospect.name} (${prospect.personality})
    
    TRANSCRIPT:
    ${transcriptText}
    
    Evaluate strictly based on the transcript.
    Provide a JSON response containing:
    1. Outcome (Booked/Closed or Not)
    2. Reason (1-2 sentences)
    3. Scorecard (0-10 integers for: rapport, framing, discovery, precision, valueArticulation, objectionHandling, confidence, nextStep)
    4. Top 3 Fixes (array of strings)
    5. Drills (object with specific text drills for discovery, pitch, and objections)
  `;

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      outcome: { type: Type.STRING },
      reason: { type: Type.STRING },
      scorecard: {
        type: Type.OBJECT,
        properties: {
          rapport: { type: Type.NUMBER },
          framing: { type: Type.NUMBER },
          discovery: { type: Type.NUMBER },
          precision: { type: Type.NUMBER },
          valueArticulation: { type: Type.NUMBER },
          objectionHandling: { type: Type.NUMBER },
          confidence: { type: Type.NUMBER },
          nextStep: { type: Type.NUMBER },
        }
      },
      topFixes: { type: Type.ARRAY, items: { type: Type.STRING } },
      drills: {
        type: Type.OBJECT,
        properties: {
          discovery: { type: Type.STRING },
          pitch: { type: Type.STRING },
          objections: { type: Type.STRING },
        }
      }
    }
  };

  const response = await ai.models.generateContent({
    model: MODEL_ID_FLASH,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: schema
    }
  });

  if (!response.text) throw new Error("Failed to generate evaluation");
  const result = JSON.parse(response.text) as EvaluationResult;

  // Defensive defaults in case model returns partial data
  if (!result.drills) {
    result.drills = {
      discovery: "Practice asking open-ended questions.",
      pitch: "Focus on problem-solution fit.",
      objections: "Acknowledge and isolate the objection."
    };
  }
  if (!result.scorecard) {
    result.scorecard = {
      rapport: 0, framing: 0, discovery: 0, precision: 0, 
      valueArticulation: 0, objectionHandling: 0, confidence: 0, nextStep: 0
    };
  }
  if (!result.topFixes) {
    result.topFixes = ["Ensure better call structure", "Listen more actively", "Set clear next steps"];
  }

  return result;
};