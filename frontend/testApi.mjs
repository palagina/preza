import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.VITE_GEMINI_API_KEY;

if (!apiKey) {
  console.error('VITE_GEMINI_API_KEY not found in .env file');
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);

async function listModels() {
  try {
    const modelInfo = await genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await modelInfo.generateContent('List available models');
    const response = await result.response;
    const text = response.text();
    console.log('Available models:', text);
  } catch (error) {
    console.error('Error listing models:', error);
  }
}

async function testApi() {
    console.log(`--- Testing API with key: ${apiKey.substring(0, 4)}...${apiKey.substring(apiKey.length - 4)} ---`);
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-pro" });
        const prompt = "Say 'Hello, world!'";
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();
        console.log("✅ API Test Successful!");
        console.log("Response:", text);
    } catch (error) {
        console.error("❌ API Test Failed!");
        if (error instanceof Error) {
            console.error("Error Message:", error.message);
        } else {
            console.error("Unknown Error:", error);
        }
    }
}


testApi();
