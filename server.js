// --- BACKEND API SETUP (Requires Node.js, Express, Mongoose, and CORS) ---
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

// 1. DEFINE THE DATA SCHEMA (MODEL)
// FIX APPLIED HERE: Removed the extra 'new'
const StageSchema = new mongoose.Schema({
  tailorName: { type: String, required: true },
  partName: { type: String, required: true },
  piecesSwitched: { type: Number, required: true },
  dateOfSwitching: { type: Date, required: true },
  ratePerPiece: { type: Number, default: 0 },
  totalRate: { type: Number, default: 0 }
});

const ItemSchema = new mongoose.Schema({
  itemName: { type: String, required: true, unique: true }, // Unique identifier for the item batch
  numberOfPieces: { type: Number, required: true },
  garmentType: { type: String, default: 'Shirt' },
  dateOfManufacturing: { type: Date, required: true },
  productionStages: [StageSchema], // Embedded sub-documents
  monthYearKey: { type: String, index: true } 
});

const Item = mongoose.model('Item', ItemSchema);


// 2. SERVER AND DATABASE CONNECTION SETUP
const app = express();
const PORT = 3000;
// CRITICAL: Replace 'mongodb://localhost:27017/garmentTracker' with your actual connection string if needed
const dbUri = "mongodb://localhost:27017/garmentTracker"; 

// Middleware
app.use(cors()); // Allows the frontend to make requests
app.use(express.json()); // Parses incoming JSON data

// Mongoose Connection
mongoose.connect(dbUri)
  .then(() => console.log('✅ MongoDB connected successfully.'))
  .catch(err => console.error('❌ MongoDB connection error:', err));


// 3. API ENDPOINTS (ROUTES)

// GET All Items (For fetchDataFromBackend)
app.get('/api/items', async (req, res) => {
  try {
    const items = await Item.find({});
    res.json(items);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching items: ' + err.message });
  }
});

// POST/PUT Item (For saveDataToBackend - Uses upsert for creation/updating)
app.post('/api/items', async (req, res) => {
  const itemData = req.body;
  try {
    // Helper to extract YYYY-MM key from DOM
    if (itemData.dateOfManufacturing) {
        itemData.monthYearKey = new Date(itemData.dateOfManufacturing).toISOString().substring(0, 7);
    }

    // Find by itemName, update the document, or create it if it doesn't exist (upsert: true)
    const updatedItem = await Item.findOneAndUpdate(
      { itemName: itemData.itemName },
      itemData,
      { new: true, upsert: true, runValidators: true }
    );
    res.status(200).json(updatedItem);
  } catch (err) {
    res.status(400).json({ message: 'Error saving item: ' + err.message });
  }
});

// DELETE Item (For deleteItem)
app.delete('/api/items/:itemName', async (req, res) => {
  try {
    const result = await Item.deleteOne({ itemName: req.params.itemName });
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Item not found.' });
    }
    res.json({ message: 'Item deleted successfully.' });
  } catch (err) {
    res.status(500).json({ message: 'Error deleting item: ' + err.message });
  }
});


// 4. START SERVER
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Ensure you start MongoDB locally before running the server!');
});