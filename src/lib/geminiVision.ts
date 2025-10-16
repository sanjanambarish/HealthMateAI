import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: import.meta.env.GEMINI_API_KEY || "" });

export interface PrescriptionAnalysis {
  extractedText: string;
  simplifiedExplanation: string;
  medicines: Array<{
    name: string;
    dosage: string;
    frequency: string;
    instructions: string;
  }>;
}

export async function analyzePrescriptionImage(imageBase64: string): Promise<PrescriptionAnalysis> {
  try {
    const base64Data = imageBase64.split(',')[1] || imageBase64;
    
    const extractionPrompt = `You are a medical prescription reader. Analyze this prescription image and extract ALL text exactly as written. 
Include doctor's name, patient name, date, all medications with their dosages, and any special instructions.
Format your response clearly with all the details you can read from the prescription.`;

    const extractionResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType: "image/jpeg",
          },
        },
        extractionPrompt,
      ],
    });

    const extractedText = extractionResponse.text || "Could not extract text from image";

    const simplificationPrompt = `You are a helpful medical assistant. Take this prescription text and create a simple, easy-to-understand explanation for a patient.

Prescription text:
${extractedText}

Create a friendly explanation that includes:
1. A brief header with clinic/doctor info if available
2. Each medicine listed with:
   - Medicine name and what it's for (in simple terms)
   - How much to take and when
   - Any important instructions or warnings
3. Follow-up information if mentioned

Use emojis (💊, 🏥, 📅, ⚠️, etc.) to make it more readable and friendly.
Keep the language simple and avoid medical jargon.`;

    const simplificationResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: simplificationPrompt,
    });

    const simplifiedText = simplificationResponse.text || "Could not simplify prescription";

    const medicinesPrompt = `Extract the medicines from this prescription text and return them as a JSON array.

Prescription text:
${extractedText}

Return ONLY a JSON array of objects with this structure:
[
  {
    "name": "Medicine name",
    "dosage": "Dosage amount",
    "frequency": "How often to take",
    "instructions": "Special instructions"
  }
]

If no medicines are found, return an empty array [].`;

    const medicinesResponse = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      config: {
        responseMimeType: "application/json",
      },
      contents: medicinesPrompt,
    });

    let medicines = [];
    try {
      const medicinesJson = medicinesResponse.text;
      if (medicinesJson) {
        medicines = JSON.parse(medicinesJson);
      }
    } catch (e) {
      console.error("Failed to parse medicines JSON:", e);
    }

    return {
      extractedText,
      simplifiedExplanation: simplifiedText,
      medicines: medicines || [],
    };

  } catch (error) {
    console.error("Error analyzing prescription:", error);
    throw new Error(`Failed to analyze prescription: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
