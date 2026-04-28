# How to Download Presentations from MongoDB

There are several ways to download and view presentations stored in MongoDB:

## Method 1: Using the Node.js Utility Script (Easiest)

### Step 1: List all presentations
```bash
cd backend
node download-presentation.js
```

This will show you all stored presentations with their IDs, names, and metadata.

### Step 2: Download a specific presentation
```bash
node download-presentation.js <PRESENTATION_ID>
```

Replace `<PRESENTATION_ID>` with the ID from the list. The file will be downloaded to `backend/downloads/`.

Example:
```bash
node download-presentation.js 6776d8f9e2a1b3c4d5e6f789
```

---

## Method 2: Using cURL Commands

### List all presentations
```bash
curl http://localhost:3000/api/presentations | jq
```

### Download a specific presentation
```bash
# Get the presentation data
curl http://localhost:3000/api/presentations/<ID> > presentation.json

# Extract and decode the file data (requires jq)
cat presentation.json | jq -r '.presentation.fileData' | base64 -d > presentation.pptx

# Open it
open presentation.pptx
```

---

## Method 3: Using a Browser + JavaScript Console

1. Open your browser's developer console (F12)
2. Navigate to your backend URL: `http://localhost:3000`
3. Run this code in the console:

```javascript
// List presentations
fetch('http://localhost:3000/api/presentations')
  .then(r => r.json())
  .then(data => console.table(data.presentations));

// Download a specific presentation (replace ID)
fetch('http://localhost:3000/api/presentations/YOUR_ID_HERE')
  .then(r => r.json())
  .then(data => {
    const presentation = data.presentation;
    
    // Decode base64
    const binary = atob(presentation.fileData);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    
    // Create and download file
    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = presentation.fileName;
    a.click();
    URL.revokeObjectURL(url);
    
    console.log('Downloaded:', presentation.fileName);
  });
```

---

## Method 4: Direct MongoDB Query (Advanced)

If you have MongoDB Compass or mongosh installed:

```bash
# Connect to your MongoDB
mongosh "your-mongodb-connection-string"

# Switch to preza database
use preza

# List all presentations
db.presentations.find({}, { fileName: 1, createdAt: 1, slideCount: 1 }).sort({ createdAt: -1 })

# Get a specific presentation (copy ID from above)
db.presentations.findOne({ _id: ObjectId("YOUR_ID_HERE") })
```

Then copy the `fileData` field and decode it using any base64 decoder.

---

## Testing the Setup

1. Start your backend:
```bash
cd backend
npm start
```

2. Generate a test presentation using your Chrome extension

3. Check if it was saved:
```bash
cd backend
node download-presentation.js
```

You should see your presentation listed!

---

## Troubleshooting

**"Module not found: node-fetch"**
```bash
cd backend
npm install node-fetch
```

**"Permission denied"**
```bash
chmod +x download-presentation.js
```

**"Cannot connect to backend"**
- Make sure your backend is running on port 3000
- Check the BACKEND_URL in the script matches your setup
- Verify MongoDB connection is working

**"No presentations found"**
- Generate at least one presentation using the extension
- Check MongoDB connection in backend logs
- Verify the upload isn't failing silently (check browser console)
