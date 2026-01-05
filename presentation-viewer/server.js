import express from 'express';
import { MongoClient, ObjectId } from 'mongodb';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// MongoDB connection
const mongoClient = new MongoClient(process.env.MONGODB_URI);
let presentationsCollection;

async function connectMongo() {
  try {
    await mongoClient.connect();
    const db = mongoClient.db('preza');
    presentationsCollection = db.collection('presentations');
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    process.exit(1);
  }
}

connectMongo();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// API: Get all presentations (metadata only)
app.get('/api/presentations', async (req, res) => {
  try {
    const presentations = await presentationsCollection
      .find({})
      .project({ 
        fileName: 1, 
        fileSize: 1, 
        themeId: 1, 
        slideCount: 1, 
        createdAt: 1,
        installationId: 1,
        inputText: 1,
        attachedFiles: 1,
        documentFiles: 1,
        imageFiles: 1,
        userHappy: 1,
        reportText: 1
      })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    
    res.json({ success: true, presentations });
  } catch (error) {
    console.error('Error fetching presentations:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Get specific presentation (with file data)
app.get('/api/presentations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const presentation = await presentationsCollection.findOne({ _id: new ObjectId(id) });
    
    if (!presentation) {
      return res.status(404).json({ success: false, error: 'Presentation not found' });
    }
    
    res.json({ success: true, presentation });
  } catch (error) {
    console.error('Error fetching presentation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Download presentation as file
app.get('/api/presentations/:id/download', async (req, res) => {
  try {
    const { id } = req.params;
    const presentation = await presentationsCollection.findOne({ _id: new ObjectId(id) });
    
    if (!presentation) {
      return res.status(404).json({ success: false, error: 'Presentation not found' });
    }
    
    // Decode base64 to binary
    const buffer = Buffer.from(presentation.fileData, 'base64');
    
    // Sanitize filename: remove or replace invalid characters for headers
    // Remove control characters, quotes, backslashes, and other problematic chars
    const sanitizedFileName = (presentation.fileName || 'presentation.pptx')
      .replace(/[\x00-\x1F\x7F"\\]/g, '') // Remove control chars, quotes, backslashes
      .replace(/[<>:"|?*]/g, '_') // Replace filesystem-unsafe chars with underscore
      .trim();
    
    // Encode filename properly for Content-Disposition (RFC 5987)
    const encodedFileName = encodeURIComponent(sanitizedFileName);
    
    // Set headers for file download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="${sanitizedFileName}"; filename*=UTF-8''${encodedFileName}`);
    res.setHeader('Content-Length', buffer.length);
    
    res.send(buffer);
  } catch (error) {
    console.error('Error downloading presentation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API: Delete presentation
app.delete('/api/presentations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await presentationsCollection.deleteOne({ _id: new ObjectId(id) });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, error: 'Presentation not found' });
    }
    
    res.json({ success: true, message: 'Presentation deleted' });
  } catch (error) {
    console.error('Error deleting presentation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Closing MongoDB connection...');
  await mongoClient.close();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`\n🚀 Presentation Viewer running on http://localhost:${PORT}`);
  console.log(`📊 Open in browser: http://localhost:${PORT}\n`);
});
