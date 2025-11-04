// --- GLOBAL CONSTANTS ---
// We keep PART_RATES and PREDEFINED_TAILORS in the frontend for quick access and less API traffic
let PART_RATES = JSON.parse(localStorage.getItem("partRates")) || {
   "batan patti": 1.10,
    "consai": 1.50,
    "back label1": 0.90,
    "back label2": 1.40,
    "back loop ready": 2.90,
    "back A & K": 1.90,
    "packet A": 2.0,
    "packet marking": 1.0,
    "Front & back attach": 1.60,
    "sleev koni patti": 4.40,
    "sleev attach": 1.80,
    "hormal": 1.30,
    "side ": 2.0,
    "coff ready": 2.50,
    "caff attach": 1.60,
    "caff pointed": 1.0,
    "collar pic ready": 3.10,
    "collar top ready": 2.10,
    "collar A & F ": 2.60,
    "batton patti label": 0.80,
    "Collar label": 0.80,
    "bottom": 1.30,
    "full finishing": 37
};
let PREDEFINED_TAILORS = ["Mehabub",
    "Pavan", "Raja", "Jaherul", "Rohit", "Rehan", "Saharul", "Hasan", "Mortin",
    "Kabir", "Prema", "Pushpa", "Sowmya", "Munna", "Firoja", "Thukal", 
    "Geetha", "Shamshul", "Hamid", "Hamir", "Saiyad", "Rakesh", "Arshapul", 
    "Ashik", "Babi", "Rakhi Bul", "Mahabur"
];

let allInventory = []; // Holds all items from all months fetched from API
let PART_OPTIONS = Object.keys(PART_RATES); 

const SELECT_ITEM_OPTION = "--- Select Item ---"; 
const ADD_NEW_TAILOR_OPTION = "--- Add New Tailor ---"; 
const ADD_NEW_PART_OPTION = "--- Add New Part ---"; 
const BACKEND_URL = "http://localhost:3000/api"; // *** CRITICAL: API URL ***

// NEW: Initialize deletedInventory from localStorage
if (typeof window.deletedInventory === 'undefined') {
    window.deletedInventory = JSON.parse(localStorage.getItem("deletedInventory")) || [];
}

// Note: defaultDomModalContent is now obsolete as we use dedicated report pages, but we keep it for resetForm compatibility.
const defaultDomModalContent = `
    <h3 style="margin-top: 0; color: var(--color-text-teal);">Filter Items Manufactured AFTER Date</h3>
    <p>Select the date to list items manufactured **AFTER** this date:</p>
    <input type="date" id="modalDOMDate" class="form-control custom-input mb-3">
    <button onclick="processDOMSelection()" class="btn custom-btn-teal me-2">✅ Run Filter</button>
    <button onclick="closeModal('domModal')" class="btn btn-danger">❌ Cancel</button>
`;


/* --- UTILITY FUNCTIONS --- */

/**
 * Gets the monthly storage key. Format: 'YYYY-MM'
 */
function getMonthYearKey(date) {
    const d = date ? new Date(date) : new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
}

/**
 * **MODIFIED:** Gets a comma-separated string of all existing monthly keys from allInventory.
 */
function getAvailableMonthKeys() {
    const keys = new Set();
    allInventory.forEach(item => {
        if (item.dateOfManufacturing) {
            keys.add(getMonthYearKey(item.dateOfManufacturing));
        }
    });
    // Sort keys in descending order (newest month first)
    return Array.from(keys).sort((a, b) => b.localeCompare(a)).join(', ');
}


/**
 * FIXED: Ensures the date string is interpreted as a local calendar date (YYYY-MM-DD)
 */
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    // If the input is already a YYYY-MM-DD string, return it directly.
    if (dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
        return dateString;
    }
    
    const date = new Date(dateString);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/**
 * Highly reliable download function using Data URI/anchor click.
 */
function downloadFile(filename, text) {
  const element = document.createElement('a');
  
  // Use Data URI method with escape() for maximum compatibility
  let csvData = 'data:text/csv;charset=utf-8,' + escape(text);

  element.setAttribute('href', csvData);
  element.setAttribute('download', filename);
  document.body.appendChild(element);
  
  // Trigger the download immediately
  element.click();
  
  // Clean up
  document.body.removeChild(element);
}

/**
 * NEW HELPER: Saves the global deletedInventory array to localStorage.
 */
function saveDeletedInventoryToLocalStorage() {
    if (typeof window.deletedInventory !== 'undefined') {
        localStorage.setItem("deletedInventory", JSON.stringify(window.deletedInventory));
    }
}


/* --- API INTEGRATION FUNCTIONS (Replaces Simulated Functions) --- */

/**
 * API: Fetches all inventory data from the backend (all months).
 * @returns {Promise<Array<object>>} All items.
 */
async function fetchDataFromBackend() {
    try {
        const response = await fetch(`${BACKEND_URL}/items`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        return data; // Returns a flat array of all items
    } catch (error) {
        console.error("Fetch Inventory Error:", error);
        // MODIFIED: Return an error object instead of an empty array to distinguish connection failure from empty data
        if (error.message.includes("Failed to fetch")) {
            // Check if on the main page or a report page to set the message
            const outputDiv = document.getElementById("outputDiv") || { innerHTML: "" };
            outputDiv.innerHTML = "🚨 **CONNECTION ERROR:** Could not reach the API server at http://localhost:3000. **ACTION:** Ensure your Node.js server is running and accessible.";
            return { error: "Connection Refused" };
        }
        const outputDiv = document.getElementById("outputDiv") || { innerHTML: "" };
        outputDiv.innerHTML = `🚨 **API Error:** ${error.message}`;
        return { error: "API Failure" };
    }
}

/**
 * API: Saves item data to the backend using POST (the backend handles upsert).
 */
async function saveDataToBackend(itemData) {
    try {
        const response = await fetch(`${BACKEND_URL}/items`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(itemData)
        });
        if (!response.ok) {
             const errorText = await response.text();
             throw new Error(`HTTP error! status: ${response.status}. Details: ${errorText}`);
        }
        const savedItem = await response.json();
        return { message: "Item saved successfully (API).", data: savedItem };
    } catch (error) {
        console.error("Save Item Error:", error);
        alert(`Error saving item: ${error.message}`);
        return { message: "Error saving item.", data: itemData };
    }
}


/**
 * MODIFIED: Finds an item across the fetched allInventory array.
 */
function findItemAcrossAllKeys(itemName) {
    const item = allInventory.find(i => i.itemName.toLowerCase() === itemName.toLowerCase());
    
    if (item) {
        // We replicate the old return structure for compatibility with existing functions
        const monthYearKey = getMonthYearKey(item.dateOfManufacturing);
        return { 
            item: item, 
            index: -1, // Index is irrelevant in flat array
            monthYearKey: monthYearKey, 
            monthInventory: null // Monthly inventory is irrelevant in flat array
        };
    }
    return null;
}


/* --- CORE FRONTEND LOGIC (ASYNCHRONOUS) --- */

/**
 * MODIFIED: Unified function to load status manually via button click.
 * This function now calls generateDetailedCompletionSummary and puts it in outputDiv.
 */
function loadItemStatus() {
    const itemName = document.getElementById("stageItemName").value.trim();
    const outputDiv = document.getElementById("outputDiv");
    
    if (!itemName || itemName === SELECT_ITEM_OPTION) {
        outputDiv.innerHTML = "Select an Item and click 'Show Status' to view details.";
        document.getElementById("item-summary-container").innerHTML = '';
        return;
    }
    
    // Find the item
    const item = allInventory.find(i => i.itemName.toLowerCase() === itemName.toLowerCase());
    
    if (!item) {
        outputDiv.innerHTML = `❌ Error: Item **${itemName}** not found in current inventory cache. Try refreshing.`;
        document.getElementById("item-summary-container").innerHTML = '';
        return;
    }
    
    // 1. CLEAR the condensed summary table above the form (As requested by user)
    displayItemCompletionSummary(''); 
    
    // 2. Display the full detailed summary in the outputDiv (NEW REQUIREMENT)
    const fullSummaryHtml = generateDetailedCompletionSummary(item);

    outputDiv.innerHTML = `
        <h4 class="custom-text-teal">🔎 Status Details for Item **${itemName}**</h4>
        ${fullSummaryHtml}
        <p class="text-muted small">This detailed status shows progress for all ${Object.keys(PART_RATES).length} parts, accounting for additive logic.</p>
    `;

    // 3. (Optional) Call function to list history/details (assuming it exists, kept commented out)
    // listItemDetails(itemName); 
}

async function populateItemDropdown(selectedName = "") {
    const fetchResult = await fetchDataFromBackend(); // Fetch latest data
    
    // Check if fetch failed due to connection error
    if (fetchResult && fetchResult.error) {
        allInventory = []; // Keep inventory empty on error
        const select = document.getElementById("stageItemName");
        if (select) {
            select.innerHTML = '<option value="" disabled selected>--- Connection Failed ---</option>';
        }
        return; 
    }
    
    allInventory = fetchResult; // Assign valid data
    
    const select = document.getElementById("stageItemName");
    if (!select) return; // Exit if not on the main page
    
    // Clear the detailed summary container on initial load/repopulation
    displayItemCompletionSummary(''); 
    
    select.innerHTML = ''; 
    let defaultOption = document.createElement('option');
    defaultOption.value = "";
    defaultOption.textContent = SELECT_ITEM_OPTION;
    defaultOption.disabled = true;
    defaultOption.selected = true;
    select.appendChild(defaultOption);
    
    // This loop now runs only if allInventory is a valid, non-error array
    allInventory.forEach(item => {
        let option = document.createElement('option');
        option.value = item.itemName;
        option.textContent = item.itemName + ` (Qty: ${item.numberOfPieces} - ${getMonthYearKey(item.dateOfManufacturing)})`;
        if (item.itemName === selectedName) {
            option.selected = true;
        }
        select.appendChild(option);
    });
}

async function checkAndLoadItem() {
    const itemNameInput = document.getElementById("itemNameInput").value.trim();
    if (!itemNameInput) { alert("Please enter an Item Name/Identifier."); return; }
    const qtyInput = document.getElementById("numberOfPieces");
    const domInput = document.getElementById("dateOfManufacturing");
    const outputDiv = document.getElementById("outputDiv");
    
    // This calls the MODIFIED findItemAcrossAllKeys, which fetches latest data
    const result = findItemAcrossAllKeys(itemNameInput); 

    qtyInput.value = "";
    domInput.value = "";
    if (result) {
        qtyInput.value = result.item.numberOfPieces;
        domInput.value = formatDate(result.item.dateOfManufacturing) || '';
        outputDiv.innerHTML = `✅ Item **${itemNameInput}** loaded for editing from monthly record ${result.monthYearKey}. You can modify Qty/DOM and click Save/Update.`;
    } else {
        outputDiv.innerHTML = `📝 Item **${itemNameInput}** not found. Ready to create new item. Enter Qty/DOM and click Save.`;
    }
}


/**
 * REFINED: Correctly implements the complex additive logic for visual consistency.
 *
 * - FF Availability: Max of (Current FF) or (Max Individual Part completion).
 * - Individual Part Availability: Min of (Batch Total, Raw Part Count + FF Count).
 */
function calculateTailorRate() {
    const partName = document.getElementById("stagePartName").value;
    let piecesSwitchedInput = document.getElementById("stagePiecesSwitched");
    const piecesSwitched = parseInt(piecesSwitchedInput.value, 10) || 0;
    const rateInput = document.getElementById("stageTotalRate");
    const itemName = document.getElementById("stageItemName").value;
    const ratePerPiece = PART_RATES[partName] || 0;
    
    // --- New Element Reference ---
    const feedbackSpan = document.getElementById("availabilityFeedback");
    
    // Default rate calculation
    if (ratePerPiece > 0 && piecesSwitched > 0) {
        rateInput.value = (piecesSwitched * ratePerPiece).toFixed(2);
    } else {
        rateInput.value = "0.00";
    }

    // --- Quantity Checking Logic (CRITICAL for visual feedback consistency) ---
    const piecesSwitchedLabel = document.querySelector('label[for="stagePiecesSwitched"]');
    
    // Reset visual state
    piecesSwitchedInput.style.borderColor = "#ccc";
    piecesSwitchedLabel.style.color = "#333";

    const outputDiv = document.getElementById("outputDiv");
    let mainFeedback = "System ready. "; // Default main output
    feedbackSpan.innerHTML = ''; // Clear feedback initially

    // Only proceed with item/part check if a valid item/part is selected
    if (itemName && partName && partName !== ADD_NEW_PART_OPTION) {
        const item = allInventory.find(i => i.itemName === itemName);
        
        if (item) {
            const totalPieces = item.numberOfPieces;
            
            // 1. Calculate historical totals
            const partSwitchTotals = {};
            item.productionStages.forEach(stage => {
                partSwitchTotals[stage.partName] = (partSwitchTotals[stage.partName] || 0) + stage.piecesSwitched;
            });
            
            const fullFinishCount = partSwitchTotals["full finishing"] || 0;
            let currentPartSwitched = partSwitchTotals[partName] || 0;
            let effectiveSwitchedCount;

            // 2. Apply the Additive Logic for the status check
            const individualParts = PART_OPTIONS.filter(p => p !== "full finishing");

            if (partName === "full finishing") {
                // FF Availability is determined by subtracting the total claims made by both FF and the max individual part.
                const maxIndividualCompletion = individualParts.reduce((max, part) => {
                    return Math.max(max, partSwitchTotals[part] || 0);
                }, 0);
                
                // CRITICAL FIX: The effective claim is the sum of raw FF and the max individual part.
                // We cap this combined claim at the total batch size.
                let combinedClaim = fullFinishCount + maxIndividualCompletion;
                effectiveSwitchedCount = Math.min(totalPieces, combinedClaim);

            } else if (fullFinishCount > 0) {
                // If entering an individual part AND FF has started, the completion is additive, capped by the total batch.
                effectiveSwitchedCount = Math.min(totalPieces, currentPartSwitched + fullFinishCount);
            } else {
                // Pure individual tracking (no FF started).
                effectiveSwitchedCount = currentPartSwitched;
            }

            // Available pieces must be calculated against the EFFECTIVE switched count to enforce the 100% stop.
            let availablePieces = totalPieces - effectiveSwitchedCount;


            // 3. Check and Display Status
            if (availablePieces <= 0) {
                piecesSwitchedInput.value = 0; 
                piecesSwitchedInput.style.borderColor = "blue";
                piecesSwitchedLabel.style.color = "blue";
                
                feedbackSpan.style.color = "blue";
                feedbackSpan.innerHTML = `🎉 **${partName} FINISHED!**<br>Total Done: ${totalPieces}`;
                
                mainFeedback = `<h4 style="color: var(--color-text-teal);">🎉 **ALERT:** ${partName} is 100% complete for Item **${itemName}**.`;
                
                outputDiv.innerHTML = mainFeedback;
                return;
            }
            
            // 4. Process Entry (Displaying status based on effective count)
            if (piecesSwitched > availablePieces) {
                // Error State: Exceeded available quantity (based on additive logic)
                piecesSwitchedInput.style.borderColor = "red";
                piecesSwitchedLabel.style.color = "red";
                
                feedbackSpan.style.color = "red";
                feedbackSpan.innerHTML = `❌ **MAX AVAILABLE: ${availablePieces}**<br>Total Done: ${effectiveSwitchedCount}`;
                
                mainFeedback = `<p style="color:red">🚨 **ERROR:** Over-entry! Only ${availablePieces} available for ${partName}.</p>`;

            } else {
                // Valid State: Show remaining pieces
                piecesSwitchedInput.style.borderColor = "green";
                piecesSwitchedLabel.style.color = "green";
                
                const remaining = availablePieces - piecesSwitched;
                
                feedbackSpan.style.color = remaining > 0 ? "green" : "#0056b3"; 
                feedbackSpan.innerHTML = `✅ **REMAINING: ${remaining}**<br>Total Done: ${effectiveSwitchedCount}`;
                
                mainFeedback = `System ready. Entry valid.`;

            }
        }
    } else {
        // If Item/Part not selected, clear feedback
        feedbackSpan.innerHTML = '';
    }
    
    // Update main output if it's not currently displaying a report
    if (outputDiv && (!outputDiv.innerHTML.includes("report-table") || mainFeedback.includes("ALERT"))) {
        outputDiv.innerHTML = mainFeedback;
    }
}
function isItemFullyCompleted(item) {
    const totalPieces = item.numberOfPieces;
    const partSwitchTotals = {};
    
    // 1. Calculate totals for all parts
    item.productionStages.forEach(stage => {
        partSwitchTotals[stage.partName] = (partSwitchTotals[stage.partName] || 0) + stage.piecesSwitched;
    });

    const fullFinishCount = partSwitchTotals["full finishing"] || 0;
    
    // 2. PATH 1: Check if ALL INDIVIDUAL parts are completed.
    // Filter out 'full finishing' from the list of parts to check.
    const individualParts = PART_OPTIONS.filter(part => part !== "full finishing");
    
    let allIndividualPartsCompleted = true;
    
    for (const part of individualParts) {
        let switchedCount = partSwitchTotals[part] || 0;
        
        // Use Additive Logic for the check: if recorded individual + FF count meets total
        let effectiveCompletion = Math.min(totalPieces, switchedCount + fullFinishCount);

        if (effectiveCompletion < totalPieces) {
            allIndividualPartsCompleted = false;
            break; 
        }
    }
    
    // If all individual parts (checked via additive logic) are complete, return true.
    if (allIndividualPartsCompleted) {
        return true;
    }
    
    // 3. PATH 2: Fallback - Check if 'full finishing' alone meets the requirement 
    if (fullFinishCount >= totalPieces) {
         return true; 
    }

    // If neither path results in 100% completion
    return false;
}


/**
 * REFINED: The logic for FF is modified to enforce the specific 100 - FF - Individual = 20 piece limit.
 * Also modified to add a unique timestamp to each entry for later deletion.
 */
async function addStageEntry() {
    const itemName = document.getElementById("stageItemName").value.trim();
    const tailorName = document.getElementById("stageTailorName").value.trim();
    const partName = document.getElementById("stagePartName").value;
    const piecesSwitched = parseInt(document.getElementById("stagePiecesSwitched").value, 10);
    const dos = document.getElementById("stageDOS").value;
    const totalRate = parseFloat(document.getElementById("stageTotalRate").value);
    const outputDiv = document.getElementById("outputDiv"); 

    if (!itemName) { alert("Validation Error: Please select an Item for tracking."); return; }
    
    // --- START: MODIFIED VALIDATION LOGIC FOR MISSING QUANTITY ---
    if (isNaN(piecesSwitched) || piecesSwitched < 1) {
        // Collect all item names for the custom alert
        const allItemNames = allInventory.map(item => item.itemName).join('\n');
        
        let customAlert = `🚨 **VALIDATION ERROR: Pieces Switched is missing or invalid.**\n\n`;
        customAlert += `The current item being tracked is: **${itemName}**.\n\n`;
        customAlert += `All available batch names in the system are:\n${allItemNames}`;
        
        alert(customAlert);
        return;
    }
    // --- END: MODIFIED VALIDATION LOGIC ---

    if (!tailorName || !partName || !dos) {
        alert("Validation Error: All Stage Entry fields must be filled.");
        return;
    }
    
    // Find the item in the current local cache (allInventory)
    const result = findItemAcrossAllKeys(itemName); 
    if (!result) { alert("Error: Item not found in any monthly record."); return; }
    const item = result.item;

    const totalPieces = item.numberOfPieces;
    let existingStages = item.productionStages;
    if (!Array.isArray(existingStages)) {
        existingStages = [];
        item.productionStages = existingStages;
    }
    
    const partSwitchTotalsCurrent = {};
    existingStages.forEach(stage => {
        partSwitchTotalsCurrent[stage.partName] = (partSwitchTotalsCurrent[stage.partName] || 0) + stage.piecesSwitched;
    });

    const individualParts = PART_OPTIONS.filter(p => p !== "full finishing");
    
    const fullFinishCountCurrent = partSwitchTotalsCurrent["full finishing"] || 0;
    let switchedCountCurrent = partSwitchTotalsCurrent[partName] || 0;
    
    // --- CRITICAL OVERLAP CHECK (LOGIC REMAINS TO PREVENT BLOCKING/POP-UP WARNINGS) ---
    
    // 1. BLOCK: If Full Finishing is 100% complete, block any new individual part entry.
    if (partName !== "full finishing" && fullFinishCountCurrent >= totalPieces) {
        alert(`❌ BLOCK: Cannot add individual part '${partName}'. 'Full Finishing' is already 100% complete (${fullFinishCountCurrent}/${totalPieces}), which covers this work. This would result in double payment.`);
        return;
    }

    // 2. BLOCK: If an Individual Part is 100% complete, block a new 'Full Finishing' entry.
    if (partName === "full finishing") {
        const completedIndividualPart = individualParts.find(part => (partSwitchTotalsCurrent[part] || 0) >= totalPieces);
        if (completedIndividualPart) {
            alert(`❌ BLOCK: Cannot add 'full finishing'. The individual part **${completedIndividualPart}** is already **100% completed** (>= ${totalPieces} pieces).`);
            return;
        }
    }
    // --- END CRITICAL OVERLAP CHECK ---

    if (isItemFullyCompleted(item)) { alert(`🎉 Item **${itemName}** is already FULLY COMPLETED! (Additive Logic Triggered)`); return; }
    
    // --- Quantity Validation (Uses Additive Logic for Final Check) ---
    let effectiveSwitchedCount;

    if (partName === "full finishing") {
        const maxIndividualCompletion = individualParts.reduce((max, part) => {
            return Math.max(max, partSwitchTotalsCurrent[part] || 0);
        }, 0);
        
        let combinedClaim = fullFinishCountCurrent + maxIndividualCompletion;
        effectiveSwitchedCount = Math.min(totalPieces, combinedClaim); 

    } else { 
        effectiveSwitchedCount = Math.min(totalPieces, switchedCountCurrent + fullFinishCountCurrent);
    }
    
    const availablePieces = totalPieces - effectiveSwitchedCount; 

    if (piecesSwitched > availablePieces) {
        alert(`❌ Only **${availablePieces}** pieces are remaining based on effective completion logic for **${partName}**. Cannot add this entry.`);
        return;
    }
    
    // Create and save new stage entry
    const newStage = {
        tailorName, partName, piecesSwitched, dateOfSwitching: dos,
        ratePerPiece: PART_RATES[partName] || 0, totalRate: totalRate,
        timestamp: Date.now().toString() // Use timestamp as a unique key for deletion
    };

    // Update the local item object's production stages
    item.productionStages.push(newStage);
    
    // Save the entire updated item object back to the API
    const response = await saveDataToBackend(item); 
    
    const refreshResult = await fetchDataFromBackend(); 
    if (!refreshResult.error) {
        allInventory = refreshResult;
    }
    
    const updatedItem = allInventory.find(i => i.itemName === itemName);
    const isCompleted = updatedItem && isItemFullyCompleted(updatedItem);
    
    const statusMessage = isCompleted ? 
        `<h4 class="text-success">🎉 Item **${itemName}** is now FULLY COMPLETED!</h4>` : 
        `<h4 class="text-primary">📝 Item **${itemName}** is still PENDING.</h4>`;

    const statusIcon = isCompleted ? '✅' : '📝';

    // --- 1. ENTRY CONFIRMATION TABLE ---
    let entryTableHtml = `<table class="table table-sm report-table">
        <thead>
            <tr>
                <th style="width: 10%;">Status</th>
                <th style="width: 15%;">Date</th>
                <th style="width: 15%;">Tailor</th>
                <th style="width: 25%;">Part</th>
                <th style="width: 10%;">Pcs</th>
                <th style="width: 15%;">Wage (₹)</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td class="fw-bold">${statusIcon}</td>
                <td>${formatDate(newStage.dateOfSwitching)}</td>
                <td>${newStage.tailorName}</td>
                <td>${newStage.partName}</td>
                <td>${newStage.piecesSwitched}</td>
                <td class="fw-bold">₹${newStage.totalRate.toFixed(2)}</td>
            </tr>
        </tbody>
    </table>`;


    // --- 2. DETAILED COMPLETION SUMMARY TABLE (Using the new helper function) ---
    const detailedSummaryHtml = generateDetailedCompletionSummary(updatedItem);


    // --- COMBINED OUTPUT ---
    outputDiv.innerHTML = `
        ${statusMessage}
        ${entryTableHtml}
        ${detailedSummaryHtml}
        <p class="text-muted small">${response.message} (Month: ${getMonthYearKey(item.dateOfManufacturing)})</p>
    `;
        
    if (isCompleted) {
        alert(`🎉 CONGRATULATIONS! Item **${itemName}** is now FULLY COMPLETED!`);
    }

    // Reset Stage Tracking form fields and clear summary container
    document.getElementById("stagePartName").value = ""; 
    document.getElementById("stagePiecesSwitched").value = "";
    document.getElementById("stageDOS").value = "";
    document.getElementById("stageTotalRate").value = "0.00";
    populatePartDropdown(); 
    displayItemCompletionSummary(''); 
}


async function saveItem() {
    const itemName = document.getElementById("itemNameInput").value.trim();
    const numberOfPieces = parseInt(document.getElementById("numberOfPieces").value, 10);
    const dom = document.getElementById("dateOfManufacturing").value;
    const garmentType = "Shirt"; 

    if (!itemName || isNaN(numberOfPieces) || numberOfPieces < 1 || !dom) { 
        alert("Please ensure all Item Data fields are filled correctly."); 
        return; 
    }
    
    // Find item to carry over existing production stages
    const result = findItemAcrossAllKeys(itemName); 
    // The previous findItemAcrossAllKeys would have already refreshed allInventory
    let productionStages = (result && result.item.productionStages) ? result.item.productionStages : [];
    // Ensure productionStages is an array
    if (!Array.isArray(productionStages)) productionStages = []; 
    
    const itemToSave = { 
        itemName, numberOfPieces, garmentType, dateOfManufacturing: dom, 
        productionStages: productionStages 
    };

    const response = await saveDataToBackend(itemToSave); // Call API POST
    
    const action = result ? "updated" : "saved";
    alert(`✅ Item Data for "${itemName}" has been successfully ${action}!`); 

    await populateItemDropdown(itemName);
    
    document.getElementById("outputDiv").innerHTML = `✅ Shirt Item **${itemName}** (Total Qty: ${numberOfPieces}) ${action} successfully. Stored under: ${getMonthYearKey(dom)}. ${response.message}`;
}

/**
 * NEW: Opens a selection list of available items to choose one for deletion.
 */
function openDeleteSelection() {
    const outputDiv = document.getElementById("outputDiv");
    
    if (allInventory.length === 0) {
        outputDiv.innerHTML = "❌ Deletion failed: No items currently loaded in inventory. Please add an item first.";
        return;
    }
    
    const itemOptions = allInventory.map(item => 
        `<option value="${item.itemName}">${item.itemName} (Qty: ${item.numberOfPieces} - DOM: ${formatDate(item.dateOfManufacturing)})</option>`
    ).join('');

    const deleteHtml = `
        <div class="box p-4 border border-danger custom-box-red-bg shadow-sm">
            <h4 class="custom-text-red">🗑️ Select Item to Soft Delete (Archive)</h4>
            <p>Select the batch identifier you want to **soft delete (archive)**. It can be restored later.</p>
            
            <label for="itemToDeleteSelect" class="form-label fw-bold">Available Item Batches:</label>
            <select id="itemToDeleteSelect" class="form-select custom-input mb-4">
                <option value="" disabled selected>--- Select Item Batch ---</option>
                ${itemOptions}
            </select>
            
            <button onclick="confirmAndDeleteSelected()" class="btn custom-btn-red me-2">🗑️ Confirm & Soft Delete</button>
            <button onclick="document.getElementById('outputDiv').innerHTML='❌ Deletion cancelled.'" class="btn custom-btn-amber">❌ Cancel</button>
        </div>
    `;

    outputDiv.innerHTML = deleteHtml;
    // Scroll outputDiv into view if it was hidden
    outputDiv.scrollIntoView({ behavior: 'smooth' });
    closeOffcanvasIfOpen();
}

/**
 * NEW: Confirms deletion and calls the main deletion logic.
 */
async function confirmAndDeleteSelected() {
    const select = document.getElementById("itemToDeleteSelect");
    const nameToDelete = select.value;
    
    if (!nameToDelete) {
        alert("Please select an item batch to delete.");
        return;
    }

    // Call the original deletion function with the selected name
    deleteItem(nameToDelete); 
}

/**
 * NEW HELPER: Closes the offcanvas menu if it's currently open.
 */
function closeOffcanvasIfOpen() {
    const offcanvasElement = document.getElementById('offcanvasNav');
    // Use the Bootstrap method to get instance and hide
    if (typeof bootstrap !== 'undefined' && bootstrap.Offcanvas) {
        const offcanvasInstance = bootstrap.Offcanvas.getInstance(offcanvasElement);
        if (offcanvasInstance) {
            offcanvasInstance.hide();
        }
    }
}


/**
 * MODIFIED: Performs a **soft delete** (moves to archive/sends DELETE API call).
 */
async function deleteItem(nameToDelete = null) {
    const outputDiv = document.getElementById("outputDiv");

    if (!nameToDelete) {
        openDeleteSelection();
        return; 
    }
    
    const result = allInventory.find(i => i.itemName.toLowerCase() === nameToDelete.toLowerCase());
    if (!result) { 
        outputDiv.innerHTML = `❌ Item with Name: ${nameToDelete} not found in live inventory.`; 
        closeOffcanvasIfOpen();
        return; 
    }

    if (!confirm(`Are you sure you want to SOFT DELETE (archive) data for ${result.itemName}? You can restore it later from the Deleted Items page.`)) {
        outputDiv.innerHTML = "❌ Deletion cancelled. Item data remains intact.";
        closeOffcanvasIfOpen();
        return;
    }

    // --- START: SOFT DELETE SIMULATION LOGIC ---
    try {
        // 1. SIMULATE API CALL to remove it from the main collection.
        // In a real app, the API would also handle moving it to an archive collection.
        const response = await fetch(`${BACKEND_URL}/items/${nameToDelete}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
             const errorText = await response.text();
             throw new Error(`HTTP error! status: ${response.status}. Details: ${errorText}`);
        }
        
        // 2. SIMULATE LOCAL SOFT DELETE:
        // a) Remove from local allInventory cache
        allInventory = allInventory.filter(i => i.itemName.toLowerCase() !== nameToDelete.toLowerCase());

        // b) Add to the simulated deleted inventory (for the report)
        if (typeof window.deletedInventory === 'undefined') {
            window.deletedInventory = [];
        }
        result.dateDeleted = new Date().toISOString();
        window.deletedInventory.push(result);
        
        // NEW: Save archive to local storage
        saveDeletedInventoryToLocalStorage();
        
        // 3. Refresh local state and inform user
        await resetForm(); 
        outputDiv.innerHTML = `✅ Shirt Item **${result.itemName}** has been **SOFT-DELETED (ARCHIVED)**. You can restore it from the Deleted Items report.`;
        closeOffcanvasIfOpen();

    } catch (error) {
        console.error("Soft Delete Item Error:", error);
        alert(`Error soft deleting item: ${error.message}`);
        outputDiv.innerHTML = `❌ Error soft deleting Item ${nameToDelete}.`;
        closeOffcanvasIfOpen();
    }
    // --- END: SOFT DELETE SIMULATION LOGIC ---
}

/**
 * MODIFIED: This function now clears the summary container to remove the table.
 */
function displayItemCompletionSummary(itemName) {
    const summaryContainer = document.getElementById("item-summary-container");
    
    // Always clear the container regardless of item selection to remove the visible table
    summaryContainer.innerHTML = ''; 
    
    if (!itemName || itemName === SELECT_ITEM_OPTION) {
        return;
    }

    // The rest of the HTML generation logic is removed from this function
    // to prevent it from displaying the table above the form.
}


/**
 * UPDATED: Generates the detailed completion table for all parts and the raw stages history.
 * Adds a DELETE button to each stage entry.
 */
function generateDetailedCompletionSummary(item) {
    if (!item) return '';

    const totalBatchQty = item.numberOfPieces;
    const partSwitchTotals = {};
    let totalWagesPaid = 0; 

    if (item.productionStages) {
        item.productionStages.forEach(stage => {
            partSwitchTotals[stage.partName] = (partSwitchTotals[stage.partName] || 0) + stage.piecesSwitched;
            const rate = stage.totalRate || (stage.piecesSwitched * (PART_RATES[stage.partName] || 0));
            totalWagesPaid += rate;
        });
    }
    const updatedFullFinishCount = partSwitchTotals["full finishing"] || 0;

    let detailedSummaryHtml = `<h5 class="custom-text-teal mt-3">Detailed Completion Summary for **${item.itemName}** (Total Qty: ${totalBatchQty})</h5>
        
        <div class="summary-box p-2 bg-light border border-info rounded-3 mb-3">
            <p class="mb-0 fw-bold custom-text-teal">💰 Total Batch Wages Paid: <span class="text-dark">₹${totalWagesPaid.toFixed(2)}</span></p>
            <p class="mb-0 text-muted small">This is the sum of all recorded payments for all stages.</p>
        </div>
        <h6 class="custom-text-teal mt-4">Completion Status by Part (Additive Logic)</h6>
        <table class="report-table table-sm">
        <thead>
            <tr>
                <th style="width: 35%;">Part Name</th>
                <th style="width: 30%;">Switched / Target</th>
                <th style="width: 35%;">Remaining</th>
            </tr>
        </thead>
        <tbody>`;

    PART_OPTIONS = Object.keys(PART_RATES); 

    PART_OPTIONS.forEach(part => {
        let currentSwitched = partSwitchTotals[part] || 0;
        let effectiveSwitched = currentSwitched;

        if (updatedFullFinishCount > 0 && part !== "full finishing") {
            effectiveSwitched = Math.min(totalBatchQty, currentSwitched + updatedFullFinishCount);
        }

        const remaining = totalBatchQty - effectiveSwitched;
        const remainingClass = remaining > 0 ? 'text-danger fw-bold' : 'text-success fw-bold';
        const completionStatus = remaining === 0 ? '✅ COMPLETED' : '⚠️ PENDING';

        detailedSummaryHtml += `
            <tr>
                <td>${part}</td>
                <td>${effectiveSwitched} / ${totalBatchQty}</td>
                <td class="${remainingClass}">${remaining} (${completionStatus})</td>
            </tr>
        `;
    });

    detailedSummaryHtml += `</tbody></table>`;
    
    // --- RAW STAGES HISTORY (FOR DELETION) ---
    detailedSummaryHtml += `<h6 class="custom-text-red mt-5">Raw Production Stage History (Delete Missed Entries Here)</h6>
        <table class="report-table table-sm">
            <thead>
                <tr>
                    <th style="width: 25%;">Date Switched</th>
                    <th style="20%;">Tailor</th>
                    <th style="25%;">Part</th>
                    <th style="10%;">Pcs</th>
                    <th style="15%;">Action</th>
                </tr>
            </thead>
            <tbody>`;

    if (item.productionStages && item.productionStages.length > 0) {
        // Sort newest first
        const sortedStages = item.productionStages.sort((a, b) => (b.timestamp || '0') - (a.timestamp || '0')); 
        
        sortedStages.forEach(stage => {
            // Use the timestamp as the unique identifier for the stage
            const stageId = stage.timestamp;
            
            detailedSummaryHtml += `
                <tr>
                    <td>${formatDate(stage.dateOfSwitching)}</td>
                    <td>${stage.tailorName}</td>
                    <td>${stage.partName}</td>
                    <td>${stage.piecesSwitched}</td>
                    <td>
                        <button class="btn custom-btn-red btn-sm" 
                            onclick="deleteStageEntry('${item.itemName}', '${stageId}')">
                            <span style="font-size: 0.8rem;">🗑️ Delete</span>
                        </button>
                    </td>
                </tr>
            `;
        });
    } else {
        detailedSummaryHtml += `<tr><td colspan="5" class="text-muted">No raw production history found for this item.</td></tr>`;
    }

    detailedSummaryHtml += `</tbody></table>`;
    
    return detailedSummaryHtml;
}


/**
 * NEW: Deletes a specific stage entry from an item's productionStages array by timestamp, 
 * saves the updated item to the API, and refreshes the status view.
 * @param {string} itemName - The name of the item batch.
 * @param {string} stageTimestamp - The unique timestamp of the stage entry to delete.
 */
async function deleteStageEntry(itemName, stageTimestamp) {
    const outputDiv = document.getElementById("outputDiv");

    if (!confirm(`Are you sure you want to delete this single stage entry (Timestamp: ${stageTimestamp}) from item **${itemName}**?`)) {
        outputDiv.innerHTML = "❌ Stage deletion cancelled.";
        return;
    }

    // 1. Find the item locally
    const itemResult = findItemAcrossAllKeys(itemName);
    if (!itemResult || !itemResult.item) {
        outputDiv.innerHTML = `❌ Error: Item **${itemName}** not found.`;
        return;
    }
    let item = itemResult.item;

    // 2. Filter out the stage using the timestamp (L909-911)
    const initialStageCount = item.productionStages.length;
    // Note: We cast stage.timestamp to string if it was saved as a number/string
    item.productionStages = item.productionStages.filter(stage => 
        (String(stage.timestamp) || '0') !== String(stageTimestamp)
    );

    if (item.productionStages.length === initialStageCount) {
        outputDiv.innerHTML = `⚠️ Error: Stage entry with ID ${stageTimestamp} not found.`;
        return;
    }
    
    // 3. Save the updated item back to the API (L920)
    const response = await saveDataToBackend(item); 

    // 4. Refresh global cache and status view
    const refreshResult = await fetchDataFromBackend(); 
    if (!refreshResult.error) {
        allInventory = refreshResult;
    }
    
    // Reload the detailed status for the user
    loadItemStatus();

    outputDiv.innerHTML = `✅ Stage entry successfully deleted from **${itemName}**. Status updated above.`;
}


// --------------------------------------------------------------------------
// REPORT 1: List All Items (By Month) - Controls injected on list-all.html
// --------------------------------------------------------------------------

/**
 * Controls Injected: Opens inline controls on the 'list-all.html' page for monthly report selection.
 */
async function openMonthSelectionForReportPage() {
    const fetchResult = await fetchDataFromBackend();
    if (fetchResult.error) return; 
    allInventory = fetchResult;

    const availableKeys = getAvailableMonthKeys(); 
    const reportContentDiv = document.getElementById("reportContent");

    if (availableKeys.length === 0) {
        reportContentDiv.innerHTML = `<h4 class="custom-text-teal">List All Items</h4><p>⚠️ No item data found in the entire inventory to report.</p>`;
        return;
    }

    reportContentDiv.innerHTML = `
        <h4 class="custom-text-teal">List All Items (By Month)</h4>
        <p>Choose one or more months (Ctrl+Click/Cmd+Click to select multiple).</p>
        <select id="reportMonthSelect" multiple size="8" class="form-select mb-3 custom-input" style="min-height: 200px;">
            ${availableKeys.split(', ').map(key => `<option value="${key}">${key}</option>`).join('')}
        </select>
        <button onclick="processMonthSelectionForReportPage()" class="btn custom-btn-teal me-2">✅ Generate Report</button>
    `;

    document.getElementById("outputDiv").innerHTML = "Select the months for your item listing and click Generate Report.";
}

/**
 * Logic: Processes the selection and displays the report inline.
 */
function processMonthSelectionForReportPage() {
    const select = document.getElementById("reportMonthSelect");
    const selectedKeys = Array.from(select.selectedOptions).map(option => option.value);
    
    if (selectedKeys.length === 0) {
        document.getElementById("outputDiv").innerHTML = "❌ Report failed: No months were selected.";
        return;
    }
    generateMonthlyItemReportOnPage(selectedKeys);
}

/**
 * Logic: Generates and displays the report based on selected months from the local allInventory cache.
 */
function generateMonthlyItemReportOnPage(selectedKeys) {
    const reportContentDiv = document.getElementById("reportContent");

    const dataToReport = allInventory.filter(item => 
        selectedKeys.some(key => getMonthYearKey(item.dateOfManufacturing) === key)
    );

    if (dataToReport.length === 0) {
        reportContentDiv.innerHTML += `<p>No shirt items found for the selected months: ${selectedKeys.join(', ')}.</p>`;
        document.getElementById("outputDiv").innerHTML = "Report finished.";
        return;
    }
    
    // Clear selection UI and display results
    reportContentDiv.innerHTML = `<h4 class="custom-text-teal">Shirt Items for Month(s): ${selectedKeys.join(', ')} (Total Items: ${dataToReport.length})</h4>`;
    let html = `<table class="report-table">
        <thead>
            <tr>
                <th>Item Name</th>
                <th>Total Qty</th>
                <th>DOM</th>
                <th>Month Key</th>
            </tr>
        </thead>
        <tbody>`;
    
    dataToReport.forEach(i => {
        html += `<tr>
            <td>${i.itemName}</td>
            <td>${i.numberOfPieces}</td>
            <td>${formatDate(i.dateOfManufacturing)}</td>
            <td>${getMonthYearKey(i.dateOfManufacturing)}</td>
        </tr>`;
    });
    
    html += `</tbody></table>
    <button onclick="openMonthSelectionForReportPage()" class="btn btn-warning mt-3">↩️ New Month Selection</button>`;
    
    reportContentDiv.innerHTML = html;
    document.getElementById("outputDiv").innerHTML = `Report complete: ${dataToReport.length} items listed.`;
}

// --------------------------------------------------------------------------
// REPORT 2: Items Manufactured After Date (DOM) - Controls injected on dom-filter.html
// --------------------------------------------------------------------------

/**
 * Controls Injected: Opens inline controls for selecting a Date of Manufacturing (DOM) filter.
 */
async function openDOMFilterOnPage() {
    const fetchResult = await fetchDataFromBackend();
    if (fetchResult.error) return; 
    allInventory = fetchResult;

    const reportContentDiv = document.getElementById("reportContent");

    reportContentDiv.innerHTML = `
        <h4 class="custom-text-teal">🗓️ List Items Manufactured AFTER Date</h4>
        <p>Select the date to list items manufactured **AFTER** this date:</p>
        <input type="date" id="reportDOMDate" class="form-control custom-input mb-3">
        <button onclick="processDOMSelectionOnPage()" class="btn custom-btn-primary me-2">✅ Run Filter</button>
    `;
    
    document.getElementById("outputDiv").innerHTML = "Select a date to view items manufactured after that date.";
}

/**
 * Logic: Processes the date selected and initiates the report.
 */
async function processDOMSelectionOnPage() {
    const dateInput = document.getElementById("reportDOMDate");
    const filterDateStr = dateInput.value;
    const reportContentDiv = document.getElementById("reportContent");

    if (!filterDateStr) {
        document.getElementById("outputDiv").innerHTML = "❌ Filter cancelled: No date was selected.";
        return;
    }

    const filterDate = new Date(filterDateStr);
    filterDate.setHours(0, 0, 0, 0);

    const filteredItems = allInventory.filter(item => {
        const itemDOM = new Date(item.dateOfManufacturing);
        itemDOM.setHours(0, 0, 0, 0);
        return itemDOM.valueOf() > filterDate.valueOf();
    });

    displayFilteredDOMReportOnPage(filteredItems, filterDateStr, reportContentDiv);
}

/**
 * Logic: Helper function to display the filtered list of items (DOM Report).
 */
function displayFilteredDOMReportOnPage(items, filterDateStr, reportContentDiv) {
    const outputDiv = document.getElementById("outputDiv");

    // Clear old form inputs
    reportContentDiv.innerHTML = "";

    if (items.length === 0) {
        reportContentDiv.innerHTML = `
            <h4 class="custom-text-teal">Items Manufactured AFTER ${filterDateStr} (Total: 0)</h4>
            <p>⚠️ No shirt items found manufactured **AFTER** ${filterDateStr}.</p>
            <button onclick="openDOMFilterOnPage()" class="btn btn-warning mt-3">↩️ New Date Filter</button>
        `;
        outputDiv.innerHTML = "Report complete.";
        return;
    }

    let html = `<h4 class="custom-text-teal">Items Manufactured AFTER ${filterDateStr} (Total: ${items.length})</h4>`;
    html += `<table class="report-table">
        <thead>
            <tr>
                <th>Item Name</th>
                <th>Total Qty</th>
                <th>DOM</th>
                <th>Month Key</th>
            </tr>
        </thead>
        <tbody>`;
    
    items.forEach(i => {
        html += `<tr>
            <td>${i.itemName}</td>
            <td>${i.numberOfPieces}</td>
            <td>${formatDate(i.dateOfManufacturing)}</td>
            <td>${getMonthYearKey(i.dateOfManufacturing)}</td>
        </tr>`;
    });
    
    html += `</tbody></table>
    <button onclick="openDOMFilterOnPage()" class="btn btn-warning mt-3">↩️ New Date Filter</button>`;
    
    reportContentDiv.innerHTML = html;
    document.getElementById("outputDiv").innerHTML = `Report complete: ${items.length} items listed.`;
}


// --------------------------------------------------------------------------
// REPORT 3: Tailor Wage Report - Controls injected on tailor-wages.html
// --------------------------------------------------------------------------

/**
 * Controls Injected: Populates and opens inline controls on the 'tailor-wages.html' page.
 */
async function openTailorReportWindowOnPage() {
    const fetchResult = await fetchDataFromBackend();
    if (fetchResult.error) return; 
    allInventory = fetchResult;
    
    const uniqueTailors = getUniqueTailors();
    const allParts = PART_OPTIONS; 
    const reportContentDiv = document.getElementById("reportContent");

    reportContentDiv.innerHTML = `
        <h4 class="custom-text-teal">Tailor Wage Report Filters</h4>
        <p>Select the tailor and optional date/part filters for the wage report.</p>
        
        <label for="reportTailorSelect" class="form-label fw-bold">Tailor Name (MANDATORY)</label>
        <select id="reportTailorSelect" class="form-select mb-3 custom-input">
            <option value="">--- Select Tailor ---</option>
            ${uniqueTailors.map(tailor => `<option value="${tailor}">${tailor.toUpperCase()}</option>`).join('')}
        </select>
        
        <label for="reportPartSelect" class="form-label fw-bold">Part Name (Optional Filter)</label>
        <select id="reportPartSelect" class="form-select mb-3 custom-input">
            <option value="">--- All Parts ---</option>
            ${allParts.map(part => `<option value="${part}">${part}</option>`).join('')}
        </select>
        
        <div class="row g-3 mb-4">
            <div class="col-md-6">
                <label for="reportDateFrom" class="form-label">Date From (DOS)</label>
                <input type="date" id="reportDateFrom" class="form-control custom-input">
            </div>
            <div class="col-md-6">
                <label for="reportDateTo" class="form-label">Date To (DOS)</label>
                <input type="date" id="reportDateTo" class="form-control custom-input">
            </div>
        </div>
        <button onclick="generatePrintReportOnPage()" class="btn custom-btn-info">✅ Generate Report</button>
    `;

    document.getElementById("outputDiv").innerHTML = "Select report parameters and click Generate Report.";
}

/**
 * Logic: Generates the HTML content, displays the report inline, and adds the WhatsApp button.
 */
function generatePrintReportOnPage() {
    const reportContentDiv = document.getElementById("reportContent");
    const outputDiv = document.getElementById("outputDiv");
    
    const targetTailor = document.getElementById("reportTailorSelect").value;
    const targetPart = document.getElementById("reportPartSelect").value;
    const dateFromStr = document.getElementById("reportDateFrom").value;
    const dateToStr = document.getElementById("reportDateTo").value;
    
    if (!targetTailor) {
        outputDiv.innerHTML = "❌ Please select a Tailor to generate the report.";
        return;
    }
    
    const dateFrom = dateFromStr ? new Date(dateFromStr) : null;
    const dateTo = dateToStr ? new Date(dateToStr) : null;
    if (dateFrom) dateFrom.setHours(0, 0, 0, 0);
    
    const tasks = [];
    let totalWages = 0;
    let totalPieces = 0;
    
    allInventory.forEach(item => {
        if (!item.productionStages) return; 
        
        item.productionStages.forEach(stage => {
            if (stage.tailorName.toLowerCase() !== targetTailor.toLowerCase()) return;
            if (targetPart && stage.partName !== targetPart) return;

            const stageDate = new Date(stage.dateOfSwitching);
            stageDate.setHours(0, 0, 0, 0); 

            if (dateFrom && stageDate.valueOf() < dateFrom.valueOf()) return;
            if (dateTo) {
                const dateToAdjusted = new Date(dateTo);
                dateToAdjusted.setHours(23, 59, 59, 999);
                if (stageDate.valueOf() > dateToAdjusted.valueOf()) return;
            }
            
            const rate = stage.totalRate || (stage.piecesSwitched * (PART_RATES[stage.partName] || 0));
            tasks.push({
                itemName: item.itemName,
                partName: stage.partName,
                piecesSwitched: stage.piecesSwitched,
                ratePerPiece: (stage.ratePerPiece || PART_RATES[stage.partName] || 0).toFixed(2),
                totalRate: rate.toFixed(2),
                dos: formatDate(stage.dateOfSwitching)
            });
            totalWages += rate;
            totalPieces += stage.piecesSwitched;
        });
    });

    const dateSummary = (dateFromStr || dateToStr) ? 
        `Date Range (DOS): **${dateFromStr || 'Start'}** to **${dateToStr || 'End'}**` : 'All Dates';

    // --- 1. GENERATE REPORT HTML ---
    let html = `
        <h4 class="custom-text-teal">Tasks Completed by ${targetTailor.toUpperCase()}</h4>
        <p>Filter: ${dateSummary} ${targetPart ? `| Part: **${targetPart}**` : ''}</p>
        
        ${tasks.length === 0 
            ? '<p>No production entries found matching the selected criteria.</p>' 
            : `
                <table class="report-table" id="wageReportTable">
                    <thead>
                        <tr>
                            <th>Item Name</th>
                            <th>Part</th>
                            <th>Pcs Switched</th>
                            <th>Rate/Pc (₹)</th>
                            <th>Total Wage (₹)</th>
                            <th>Date Completed</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tasks.map(t => `
                            <tr>
                                <td>${t.itemName}</td>
                                <td>${t.partName}</td>
                                <td>${t.piecesSwitched}</td>
                                <td>₹${t.ratePerPiece}</td>
                                
                                <td>₹${t.totalRate}</td>
                                <td>${t.dos}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div class="summary-box" id="reportSummaryBox">
                    Summary:<br>
                    **Total Pieces Switched:** ${totalPieces}<br>
                    **TOTAL WAGES PAYABLE:** **₹${totalWages.toFixed(2)}**
                </div>
                
                <div class="mt-4">
                    <button onclick="openWhatsAppModal('${targetTailor}', '₹${totalWages.toFixed(2)}')" class="btn custom-btn-success me-2">📲 Send via WhatsApp</button>
                    <button onclick="openTailorReportWindowOnPage()" class="btn btn-warning">↩️ New Tailor Report</button>
                </div>
            `
        }
    `;

    reportContentDiv.innerHTML = html;
    outputDiv.innerHTML = `Report complete: ${tasks.length} tasks listed.`;
}

/**
 * Opens a modal for the user to enter a WhatsApp number before sending the report.
 * @param {string} tailorName - The name of the tailor.
 * @param {string} totalWage - The total wage amount.
 */
function openWhatsAppModal(tailorName, totalWage) {
    const reportTable = document.getElementById("wageReportTable");
    if (!reportTable) {
        alert("Report table not found. Please regenerate the report.");
        return;
    }
    
    // Get the HTML table data
    let tableText = 'Production Details:\n';
    const rows = reportTable.querySelectorAll("tr");
    rows.forEach((row, index) => {
        if (index === 0) return; // Skip header row
        const cols = row.querySelectorAll("td");
        // Format as [Item, Part, Pcs, Wage] for WhatsApp readability
        tableText += `[I: ${cols[0].innerText}, P: ${cols[1].innerText}, Q: ${cols[2].innerText}, W: ${cols[4].innerText}]\n`;
    });

    const summaryBox = document.getElementById("reportSummaryBox");
    const summaryText = summaryBox ? summaryBox.innerText.replace(/\s+/g, ' ') : '';
    
    // Final report text content
    const reportText = `*Wage Report for ${tailorName}*:\n\n${summaryText}\n\n${tableText}\nGenerated by SM Garments Tracker.`;
    
    const outputDiv = document.getElementById("outputDiv");
    
    // Inject the temporary input form into the outputDiv
    outputDiv.innerHTML = `
        <div class="box p-4 border border-success rounded-3 shadow-sm">
            <h4 class="custom-text-success">📲 Share Report via WhatsApp</h4>
            <p>Enter the mobile number (with country code, e.g., 919876543210) to send the report for **${tailorName}** (Total Wage: ${totalWage}).</p>
            
            <label for="whatsappNumberInput" class="form-label fw-bold">WhatsApp Number</label>
            <input type="tel" id="whatsappNumberInput" class="form-control custom-input mb-4" placeholder="e.g., 919876543210" required>
            
            <button onclick="sendWhatsAppReport('${encodeURIComponent(reportText)}')" class="btn custom-btn-success me-2">✅ Send Report</button>
            <button onclick="document.getElementById('outputDiv').innerHTML='Select report parameters and click Generate Report.'" class="btn custom-btn-amber">❌ Cancel</button>
        </div>
    `;
    
    outputDiv.scrollIntoView({ behavior: 'smooth' });
}

/**
 * Creates the WhatsApp link and opens it.
 * @param {string} encodedReportText - The URL-encoded text of the report.
 */
function sendWhatsAppReport(encodedReportText) {
    const numberInput = document.getElementById("whatsappNumberInput");
    const phoneNumber = numberInput.value.trim().replace(/[^0-9]/g, ''); // Clean number
    
    if (!phoneNumber) {
        alert("Please enter a valid WhatsApp number.");
        return;
    }

    // Construct the WhatsApp Web/API link
    const whatsappLink = `https://wa.me/${phoneNumber}?text=${encodedReportText}`;
    
    // Open the link in a new tab/window
    window.open(whatsappLink, '_blank');
    
    // Provide feedback to the user
    document.getElementById("outputDiv").innerHTML = `✅ **WhatsApp link generated!** Please check the new tab/window to confirm sending the report to ${phoneNumber}.`;
}

// --------------------------------------------------------------------------
// REPORT 4: Items Missing Specific Part - Controls injected on missing-parts.html
// --------------------------------------------------------------------------

/**
 * Controls Injected: Opens inline controls on the 'missing-parts.html' page.
 */
async function openMissingPartSelectionOnPage() {
    const fetchResult = await fetchDataFromBackend();
    if (fetchResult.error) return; 
    allInventory = fetchResult;
    
    const allParts = PART_OPTIONS; 
    const reportContentDiv = document.getElementById("reportContent");

    reportContentDiv.innerHTML = `
        <h4 class="custom-text-red">⚠️ List Items Missing a Specific Part</h4>
        <p>Select the part to check for **pending** items:</p>
        <select id="reportPartSelect" class="form-select mb-3 custom-input">
            <option value="">--- Select Part ---</option>
            ${allParts.map(part => `<option value="${part}">${part}</option>`).join('')}
        </select>
        <button onclick="processMissingPartSelectionOnPage()" class="btn custom-btn-red me-2">🔍 Run Report</button>
    `;

    document.getElementById("outputDiv").innerHTML = "Select the part for the pending items report.";
}

/**
 * Logic: Processes the part selection and filters the inventory.
 */
async function processMissingPartSelectionOnPage() {
    const partSelect = document.getElementById("reportPartSelect");
    const targetPart = partSelect.value;
    const reportContentDiv = document.getElementById("reportContent");
    const outputDiv = document.getElementById("outputDiv");

    if (!targetPart) {
        outputDiv.innerHTML = "❌ Report cancelled: No part was selected.";
        return;
    }

    const pendingItems = allInventory.filter(item => {
        if (!item.productionStages) return item.numberOfPieces > 0;
        
        const fullFinishCount = item.productionStages
            .filter(stage => stage.partName === "full finishing")
            .reduce((sum, stage) => sum + stage.piecesSwitched, 0);

        let switchedCount = item.productionStages
            .filter(stage => stage.partName === targetPart)
            .reduce((sum, stage) => sum + stage.piecesSwitched, 0);

        if (fullFinishCount > 0 && targetPart !== "full finishing") {
            switchedCount = Math.min(item.numberOfPieces, switchedCount + fullFinishCount);
        }
        
        return switchedCount < item.numberOfPieces;
    });

    displayMissingPartReportOnPage(pendingItems, targetPart, reportContentDiv);
}

/**
 * Logic: Displays the final report table for items missing the specified part.
 */
function displayMissingPartReportOnPage(items, targetPart, reportContentDiv) {
    const outputDiv = document.getElementById("outputDiv");

    reportContentDiv.innerHTML = ""; // Clear form

    if (items.length === 0) {
        reportContentDiv.innerHTML = `
            <h4 class="custom-text-teal">Part Status: ${targetPart}</h4>
            <p>🎉 All items in the inventory are **COMPLETED** for the part: **${targetPart}**!</p>
            <button onclick="openMissingPartSelectionOnPage()" class="btn btn-warning mt-3">↩️ New Part Check</button>
        `;
        outputDiv.innerHTML = "Report finished.";
        return;
    }

    let html = `<h4 class="custom-text-red">Items PENDING for Part: **${targetPart}** (Total Pending Items: ${items.length})</h4>`;
    html += `<table class="report-table">
        <thead>
            <tr>
                <th>Item Name</th>
                <th>Total Batch Qty</th>
                <th>Switched Pieces (for ${targetPart})</th>
                <th>Pending Pieces</th>
                <th>DOM</th>
                <th>Month Key</th>
            </tr>
        </thead>
        <tbody>`;
    
    items.forEach(item => {
        if (!item.productionStages) item.productionStages = []; 
        
        const fullFinishCount = item.productionStages
            .filter(stage => stage.partName === "full finishing")
            .reduce((sum, stage) => sum + stage.piecesSwitched, 0);
        
        let switchedCount = item.productionStages
            .filter(stage => stage.partName === targetPart)
            .reduce((sum, stage) => sum + stage.piecesSwitched, 0);

        if (fullFinishCount > 0 && targetPart !== "full finishing") {
            switchedCount = Math.min(item.numberOfPieces, switchedCount + fullFinishCount);
        }
        
        const pendingCount = item.numberOfPieces - switchedCount;

        html += `<tr>
            <td>${item.itemName}</td>
            <td>${item.numberOfPieces}</td>
            <td>${switchedCount}</td>
            <td class="fw-bold text-danger">**${pendingCount}**</td>
            <td>${formatDate(item.dateOfManufacturing)}</td>
            <td>${getMonthYearKey(item.dateOfManufacturing)}</td>
        </tr>`;
    });
    
    html += `</tbody></table>
    <button onclick="openMissingPartSelectionOnPage()" class="btn btn-warning mt-3">↩️ New Part Check</button>`;

    reportContentDiv.innerHTML = html;
    outputDiv.innerHTML = `Report complete: ${items.length} items are pending for ${targetPart}.`;
}

// --------------------------------------------------------------------------
// REPORT 5: Completion Status - Runs report on completion-status.html
// --------------------------------------------------------------------------

/**
 * MODIFIED: Runs the completion report directly when the completion-status.html page loads.
 * Lists BOTH fully completed items and pending items.
 */
async function listAllCompletionReportsOnPage() {
    const fetchResult = await fetchDataFromBackend();
    if (fetchResult.error) return; 
    allInventory = fetchResult;

    const reportContentDiv = document.getElementById("reportContent");
    const outputDiv = document.getElementById("outputDiv");
    
    // Separate items into two lists using the existing helper function
    const fullyCompletedItems = allInventory.filter(item => isItemFullyCompleted(item));
    const pendingItems = allInventory.filter(item => !isItemFullyCompleted(item));
    
    if (allInventory.length === 0) {
        reportContentDiv.innerHTML = `<h4 class="custom-text-teal">Completion Status</h4><p>No items found in the inventory to report.</p>`;
        outputDiv.innerHTML = "Report finished.";
        return;
    }
    
    let html = `<h4 class="custom-text-teal">✅ Production Completion Status Breakdown</h4>`;

    // --- 1. COMPLETED ITEMS TABLE ---
    let completedHtml = `<h5 class="custom-text-success mt-4">Items 100% COMPLETED (${fullyCompletedItems.length}):</h5>`;
    if (fullyCompletedItems.length > 0) {
        completedHtml += `<table class="report-table">
            <thead>
                <tr>
                    <th>Item Name</th>
                    <th>Total Qty</th>
                    <th>DOM</th>
                    <th>Month Key</th>
                </tr>
            </thead>
            <tbody>`;
        
        fullyCompletedItems.forEach(i => {
            completedHtml += `<tr>
                <td>${i.itemName}</td>
                <td>${i.numberOfPieces}</td>
                <td>${formatDate(i.dateOfManufacturing)}</td>
                <td>${getMonthYearKey(i.dateOfManufacturing)}</td>
            </tr>`;
        });
        completedHtml += `</tbody></table>`;
    } else {
        completedHtml += `<p class="alert alert-success custom-box-success-bg">🎉 No items currently marked as 100% completed.</p>`;
    }
    html += completedHtml;

    // --- 2. PENDING ITEMS TABLE ---
    let pendingHtml = `<h5 class="custom-text-red mt-5">⚠️ Items Still PENDING (${pendingItems.length}):</h5>`;
    if (pendingItems.length > 0) {
        pendingHtml += `<table class="report-table">
            <thead>
                <tr>
                    <th>Item Name</th>
                    <th>Total Qty</th>
                    <th>DOM</th>
                    <th>Month Key</th>
                </tr>
            </thead>
            <tbody>`;
        
        pendingItems.forEach(i => {
            pendingHtml += `<tr>
                <td>${i.itemName}</td>
                <td>${i.numberOfPieces}</td>
                <td>${formatDate(i.dateOfManufacturing)}</td>
                <td>${getMonthYearKey(i.dateOfManufacturing)}</td>
            </tr>`;
        });
        pendingHtml += `</tbody></table>`;
    } else {
        pendingHtml += `<p class="alert alert-info custom-box-primary-bg">🎉 All items currently in the inventory are 100% completed!</p>`;
    }
    html += pendingHtml;

    reportContentDiv.innerHTML = html;
    outputDiv.innerHTML = `Report complete: ${fullyCompletedItems.length} completed and ${pendingItems.length} pending items listed.`;
}

// --------------------------------------------------------------------------
// REPORT 6: Detailed Batch Breakdown - Runs report on batch-details.html
// --------------------------------------------------------------------------

/**
 * UPDATED: Runs the detailed batch breakdown report. 
 * Lists all items and their complete production history (stages) and adds a Share Summary button.
 * The shared WhatsApp summary is now simplified to exclude tailor list and DOM.
 */
async function listDetailedBatchBreakdown() {
    const fetchResult = await fetchDataFromBackend(); 
    if (fetchResult.error) return; 
    allInventory = fetchResult;

    const reportContentDiv = document.getElementById("reportContent");
    const outputDiv = document.getElementById("outputDiv");
    
    if (allInventory.length === 0) {
        reportContentDiv.innerHTML = `<h4 class="custom-text-teal">Detailed Batch Breakdown</h4><p>No items found in the inventory to report.</p>`;
        outputDiv.innerHTML = "Report finished.";
        return;
    }
    
    let html = `<h4 class="custom-text-teal">Detailed Production History for All Batches (Total: ${allInventory.length})</h4>`;
    
    allInventory.forEach(item => {
        // Calculate wages and collect unique tailor names
        const uniqueTailors = new Set();
        const itemWagesPaid = item.productionStages 
            ? item.productionStages.reduce((sum, stage) => {
                if (stage.tailorName) uniqueTailors.add(stage.tailorName);
                return sum + (stage.totalRate || (stage.piecesSwitched * (PART_RATES[stage.partName] || 0)));
            }, 0) 
            : 0;

        const tailorsList = Array.from(uniqueTailors).join(', ');
        
        // --- START: NEW SIMPLIFIED SHAREABLE SUMMARY TEXT ---
        const shareSummaryText = `*Batch Summary: ${item.itemName}*\n` +
                                 `--------------------------\n` +
                                 `Total Quantity: ${item.numberOfPieces} Pcs\n` +
                                 `Total Wages Claimed: ₹${itemWagesPaid.toFixed(2)}`;
        // --- END: NEW SIMPLIFIED SHAREABLE SUMMARY TEXT ---

        html += `
            <div class="summary-box mt-4 p-3 bg-light border border-info rounded-3">
                <h5 class="mb-1 custom-text-teal fw-bold">Batch: ${item.itemName}</h5>
                <p class="mb-1 small">Total Qty: ${item.numberOfPieces} | DOM: ${formatDate(item.dateOfManufacturing)} | Month: ${getMonthYearKey(item.dateOfManufacturing)}</p>
                <p class="mb-1 small fw-bold text-success">Total Wages Claimed: ₹${itemWagesPaid.toFixed(2)}</p>
                <p class="mb-1 small text-muted">Tailors: ${tailorsList || 'N/A'}</p>
                
                <button onclick="openBatchWhatsAppModal('${encodeURIComponent(shareSummaryText)}')" class="btn custom-btn-success btn-sm mt-2">📲 Share Batch Summary</button>
        `;
        
        if (!item.productionStages || item.productionStages.length === 0) {
            html += `<p class="text-muted small">No production stages recorded for this batch.</p></div>`;
            return;
        }

        html += `<table class="report-table table-sm mt-2">
            <thead>
                <tr>
                    <th style="width: 20%;">Date Switched</th>
                    <th style="width: 20%;">Tailor</th>
                    <th style="width: 20%;">Part</th>
                    <th style="width: 10%;">Pcs</th>
                    <th style="width: 15%;">Rate/Pc (₹)</th>
                    <th style="width: 15%;">Total Wage (₹)</th>
                </tr>
            </thead>
            <tbody>`;

        item.productionStages.forEach(stage => {
            const ratePerPiece = stage.ratePerPiece || PART_RATES[stage.partName] || 0;
            const totalRate = stage.totalRate || (stage.piecesSwitched * ratePerPiece);

            html += `
                <tr>
                    <td>${formatDate(stage.dateOfSwitching)}</td>
                    <td>${stage.tailorName}</td>
                    <td>${stage.partName}</td>
                    <td>${stage.piecesSwitched}</td>
                    <td>₹${ratePerPiece.toFixed(2)}</td>
                    <td>₹${totalRate.toFixed(2)}</td>
                </tr>
            `;
        });

        html += `</tbody></table></div>`;
    });
    
    reportContentDiv.innerHTML = html;
    outputDiv.innerHTML = `Report complete: Detailed breakdown for ${allInventory.length} batches listed.`;
}

/**
 * NEW: Opens a modal for the user to enter a WhatsApp number before sending the Batch Summary.
 * @param {string} encodedSummaryText - The URL-encoded summary text.
 */
function openBatchWhatsAppModal(encodedSummaryText) {
    const outputDiv = document.getElementById("outputDiv");
    
    // Inject the temporary input form into the outputDiv
    outputDiv.innerHTML = `
        <div class="box p-4 border border-success rounded-3 shadow-sm">
            <h4 class="custom-text-success">📲 Share Batch Summary via WhatsApp</h4>
            <p>Enter the mobile number (with country code, e.g., 919876543210) to send this summarized batch report.</p>
            
            <label for="whatsappBatchNumberInput" class="form-label fw-bold">WhatsApp Number</label>
            <input type="tel" id="whatsappBatchNumberInput" class="form-control custom-input mb-4" placeholder="e.g., 919876543210" required>
            
            <button onclick="sendBatchWhatsAppReport('${encodedSummaryText}')" class="btn custom-btn-success me-2">✅ Send Summary</button>
            <button onclick="listDetailedBatchBreakdown()" class="btn custom-btn-amber">↩️ Back to Report</button>
        </div>
    `;
    
    outputDiv.scrollIntoView({ behavior: 'smooth' });
}

/**
 * NEW: Creates the WhatsApp link and opens it for the Batch Summary.
 * @param {string} encodedReportText - The URL-encoded text of the summary.
 */
function sendBatchWhatsAppReport(encodedReportText) {
    const numberInput = document.getElementById("whatsappBatchNumberInput");
    const phoneNumber = numberInput.value.trim().replace(/[^0-9]/g, ''); // Clean number
    
    if (!phoneNumber) {
        alert("Please enter a valid WhatsApp number.");
        return;
    }

    // Construct the WhatsApp Web/API link
    const whatsappLink = `https://wa.me/${phoneNumber}?text=${encodedReportText}`;
    
    // Open the link in a new tab/window
    window.open(whatsappLink, '_blank');
    
    // Provide feedback to the user
    document.getElementById("outputDiv").innerHTML = `✅ **WhatsApp link generated!** Please check the new tab/window to confirm sending the summary to ${phoneNumber}.`;
}


// --------------------------------------------------------------------------
// REPORT 7: Deleted Items View - Controls injected on deleted-items.html
// --------------------------------------------------------------------------

// NOTE: These functions simulate interaction with a soft-delete API endpoint 
// which is assumed to exist on the backend (e.g., /items/archive).

/**
 * NEW: Navigates to the deleted items report page.
 */
async function openDeletedItemsPage() {
    window.location.href = 'reports/deleted-items.html';
}

/**
 * NEW: Simulates fetching and displaying the list of soft-deleted items.
 */
async function listDeletedItemsReportOnPage() {
    // 1. Fetch live data first
    const fetchResult = await fetchDataFromBackend();
    if (fetchResult.error) return; 
    
    // The deletedInventory array is now loaded from local storage upon script initialization.
    const deletedItems = window.deletedInventory; 

    const reportContentDiv = document.getElementById("reportContent");
    const outputDiv = document.getElementById("outputDiv");

    let html = `<h4 class="custom-text-red">🗑️ Deleted Items Archive (Total: ${deletedItems.length})</h4>`;
    
    if (deletedItems.length === 0) {
        html += `<p class="alert alert-info custom-box-primary-bg">🎉 No items found in the archive.</p>`;
    } else {
        html += `<p class="text-muted">Items below can be restored to the main inventory or permanently deleted.</p>`;
        html += `<table class="report-table">
            <thead>
                <tr>
                    <th>Item Name</th>
                    <th>Total Qty</th>
                    <th>DOM</th>
                    <th>Date Deleted</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>`;
        
        deletedItems.forEach(i => {
            html += `<tr>
                <td>${i.itemName}</td>
                <td>${i.numberOfPieces}</td>
                <td>${formatDate(i.dateOfManufacturing)}</td>
                <td>${formatDate(i.dateDeleted || new Date().toISOString())}</td>
                <td>
                    <button class="btn custom-btn-success btn-sm me-2" onclick="restoreDeletedItem('${i.itemName}')">↩️ Restore</button>
                    <button class="btn custom-btn-red btn-sm" onclick="hardDeleteItem('${i.itemName}')">❌ Hard Delete</button>
                </td>
            </tr>`;
        });
        html += `</tbody></table>`;
    }
    
    // Add the "Hard Reset" button to this page (as it relates to deletion/cleanup)
    html += `
        <h5 class="custom-text-red mt-5">🚨 **DANGER ZONE: System-Wide Reset**</h5>
        <p class="text-danger">This button will simulate a full wipe of all inventory and archive data. This action is **irreversible**.</p>
        <button onclick="resetAllData()" class="btn custom-btn-red btn-lg">⚠️ **PERMANENTLY RESET ALL DATA** ⚠️</button>
    `;

    reportContentDiv.innerHTML = html;
    outputDiv.innerHTML = `Report complete: ${deletedItems.length} items found in the archive.`;
}

/**
 * MODIFIED: Simulates restoring a soft-deleted item.
 */
async function restoreDeletedItem(itemName) {
    if (!confirm(`Are you sure you want to RESTORE the item **${itemName}** to the main inventory?`)) {
        return;
    }

    // SIMULATION: Move item from deletedInventory back to allInventory cache and call SAVE to API
    const itemIndex = window.deletedInventory.findIndex(i => i.itemName === itemName);
    if (itemIndex === -1) {
        alert(`Error: Item ${itemName} not found in archive.`);
        return;
    }
    
    const itemToRestore = window.deletedInventory.splice(itemIndex, 1)[0];
    
    // Call the existing save function to push it back to the live database
    const saveResponse = await saveDataToBackend(itemToRestore); 
    
    if (saveResponse.message.includes("Error")) {
        alert(`Failed to restore item: ${saveResponse.message}`);
        // Restore it to the local deleted array if API fails
        window.deletedInventory.push(itemToRestore); 
        listDeletedItemsReportOnPage();
        return;
    }
    
    // NEW: Save updated archive to local storage
    saveDeletedInventoryToLocalStorage();
    
    alert(`✅ Item **${itemName}** has been successfully RESTORED and saved to the main inventory.`);
    await resetForm(); // Refresh global inventory and forms
    listDeletedItemsReportOnPage(); // Refresh the report page
}

/**
 * MODIFIED: Simulates permanently deleting a soft-deleted item from the archive.
 */
async function hardDeleteItem(itemName) {
    if (!confirm(`🚨 WARNING: Are you sure you want to PERMANENTLY DELETE the item **${itemName}** from the database? This is IRREVERSIBLE.`)) {
        return;
    }
    
    // SIMULATION: Remove item from the local deletedInventory
    const itemIndex = window.deletedInventory.findIndex(i => i.itemName === itemName);
    if (itemIndex === -1) {
        alert(`Error: Item ${itemName} not found in archive.`);
        return;
    }
    
    window.deletedInventory.splice(itemIndex, 1);
    
    // In a real app, you'd call an API endpoint for a hard delete:
    // await fetch(`${BACKEND_URL}/items/archive/${itemName}`, { method: 'DELETE' });

    // NEW: Save updated archive to local storage
    saveDeletedInventoryToLocalStorage();
    
    alert(`✅ Item **${itemName}** has been PERMANENTLY DELETED from the archive.`);
    listDeletedItemsReportOnPage(); // Refresh the report page
}

/**
 * MODIFIED: Simulates wiping the entire inventory. DANGEROUS!
 */
async function resetAllData() {
    const confirmation = prompt("🚨 **FINAL WARNING:** Type 'YES' in capital letters to PERMANENTLY WIPE all inventory and archive data. This action is irreversible.");
    
    if (confirmation !== 'YES') {
        alert("❌ Full Data Wipe Cancelled.");
        return;
    }

    // In a real app, you'd call an API endpoint like:
    // await fetch(`${BACKEND_URL}/admin/hard-reset`, { method: 'POST' });
    
    // SIMULATION: Clear local inventory and deleted inventory
    allInventory = []; 
    if (typeof window.deletedInventory !== 'undefined') {
        window.deletedInventory = [];
    }
    
    // NEW: Save empty archive to local storage
    saveDeletedInventoryToLocalStorage();
    
    alert("🔥 ALL DATA HAS BEEN SIMULATED AS WIPED. The local cache is now empty.");
    await resetForm(); 
    listDeletedItemsReportOnPage(); // Refresh the report page to show empty state
}


// --------------------------------------------------------------------------
// EXPORT FUNCTIONS (MODIFIED FOR PAGE OUTPUT)
// --------------------------------------------------------------------------

/**
 * MODIFIED: Function to navigate to the export page.
 */
async function listExportData() {
    window.location.href = 'reports/export-data.html';
}

/**
 * NEW: Opens a modal/output area to share a consolidated summary of 
 * multiple selected batches via WhatsApp.
 * @param {Array<object>} itemsToShare - Array of item objects (batches) to summarize.
 * @param {string} filterSummary - A string describing the filters applied.
 */
function openWhatsAppShareModalForSelectedBatches(itemsToShare, filterSummary) {
    const outputDiv = document.getElementById("outputDiv");

    if (itemsToShare.length === 0) {
        outputDiv.innerHTML = "❌ No items matched the selected filters to share.";
        return;
    }

    let consolidatedSummary = `*Consolidated Batch Summary*\n`;
    consolidatedSummary += `------------------------------------\n`;
    consolidatedSummary += `Filters Applied: ${filterSummary || 'None'}\n\n`;

    let grandTotalPieces = 0;
    let grandTotalWages = 0;

    itemsToShare.forEach(item => {
        // Calculate Total Wages for the batch
        const itemWagesPaid = item.productionStages 
            ? item.productionStages.reduce((sum, stage) => {
                return sum + (stage.totalRate || (stage.piecesSwitched * (PART_RATES[stage.partName] || 0)));
            }, 0) 
            : 0;
        
        grandTotalPieces += item.numberOfPieces;
        grandTotalWages += itemWagesPaid;

        consolidatedSummary += `* ${item.itemName} (Qty: ${item.numberOfPieces}) | Cost: ₹${itemWagesPaid.toFixed(2)}\n`;
    });

    consolidatedSummary += `\n*GRAND TOTALS:*\n`;
    consolidatedSummary += `Total Batches: ${itemsToShare.length}\n`;
    consolidatedSummary += `Total Pieces: ${grandTotalPieces}\n`;
    consolidatedSummary += `Total Wages Claimed: ₹${grandTotalWages.toFixed(2)}\n`;
    
    // URL-encode the final text
    const encodedSummaryText = encodeURIComponent(consolidatedSummary);

    // Inject the temporary input form into the outputDiv
    outputDiv.innerHTML = `
        <div class="box p-4 border border-success rounded-3 shadow-sm">
            <h4 class="custom-text-success">📲 Share Consolidated Summary via WhatsApp</h4>
            <p>The consolidated summary for **${itemsToShare.length} batches** is ready to send. Enter the recipient number below.</p>
            
            <label for="whatsappBatchNumberInput" class="form-label fw-bold">WhatsApp Number</label>
            <input type="tel" id="whatsappBatchNumberInput" class="form-control custom-input mb-4" placeholder="e.g., 919876543210" required>
            
            <button onclick="sendBatchWhatsAppReportForSelection('${encodedSummaryText}')" class="btn custom-btn-success me-2">✅ Send Summary</button>
            <button onclick="openExportPage()" class="btn custom-btn-amber">❌ Cancel / Back to Filters</button>
        </div>
    `;
    
    outputDiv.scrollIntoView({ behavior: 'smooth' });
}

/**
 * NEW: Creates the WhatsApp link and opens it for the Consolidated Batch Summary.
 * @param {string} encodedReportText - The URL-encoded text of the summary.
 */
function sendBatchWhatsAppReportForSelection(encodedReportText) {
    const numberInput = document.getElementById("whatsappBatchNumberInput");
    const phoneNumber = numberInput.value.trim().replace(/[^0-9]/g, ''); // Clean number
    
    if (!phoneNumber) {
        alert("Please enter a valid WhatsApp number.");
        return;
    }

    const whatsappLink = `https://wa.me/${phoneNumber}?text=${encodedReportText}`;
    
    window.open(whatsappLink, '_blank');
    
    document.getElementById("outputDiv").innerHTML = `✅ **WhatsApp link generated!** Please check the new tab/window to confirm sending the summary to ${phoneNumber}.`;
}

/**
 * MODIFIED: Populates and displays the export controls inline on the export-data.html page.
 * Includes new Date Range inputs and a button for sharing the summary.
 */
async function openExportPage() {
    const fetchResult = await fetchDataFromBackend();
    if (fetchResult.error) return; 
    allInventory = fetchResult;

    const outputDiv = document.getElementById("outputDiv");
    const reportContentDiv = document.getElementById("reportContent");
    const availableKeys = getAvailableMonthKeys().split(', ').filter(key => key.trim() !== "");
    const uniqueTailors = getUniqueTailors();
    const allParts = PART_OPTIONS;

    if (availableKeys.length === 0) {
        reportContentDiv.innerHTML = `<h4 class="custom-text-teal">Export Data</h4><p>⚠️ No item data found in the entire inventory to export.</p>`;
        return;
    }
    
    // Dynamically set content for export controls in the reportContent div
    reportContentDiv.innerHTML = `
        <h4 class="custom-text-teal">⬇️ Export/Share Data Filters</h4>
        <p class="text-muted">Select the data to export. (Ctrl+Click to select multiple months).</p>
        
        <label for="modalExportSelect" class="form-label fw-bold">Select Months</label>
        <select id="modalExportSelect" multiple size="6" class="form-select mb-3 custom-input">
            ${availableKeys.map(key => `<option value="${key}">${key}</option>`).join('')}
        </select>

        <label for="exportTailorFilter" class="form-label fw-bold">Filter by Tailor (Optional)</label>
        <select id="exportTailorFilter" class="form-select mb-3 custom-input">
            <option value="">--- All Tailors ---</option>
            ${uniqueTailors.map(tailor => `<option value="${tailor}">${tailor.toUpperCase()}</option>`).join('')}
        </select>

        <label for="exportPartFilter" class="form-label fw-bold">Filter by Part (Optional)</label>
        <select id="exportPartFilter" class="form-select mb-4 custom-input">
            <option value="">--- All Parts ---</option>
            ${allParts.map(part => `<option value="${part}">${part}</option>`).join('')}
        </select>

        <div class="row g-3 mb-4">
            <h5 class="custom-text-teal mt-3">Filter by Date of Switching (DOS) Range (Optional)</h5>
            <div class="col-md-6">
                <label for="exportDateFrom" class="form-label">Date From (DOS)</label>
                <input type="date" id="exportDateFrom" class="form-control custom-input">
            </div>
            <div class="col-md-6">
                <label for="exportDateTo" class="form-label">Date To (DOS)</label>
                <input type="date" id="exportDateTo" class="form-control custom-input">
            </div>
        </div>
        
        <div class="d-flex gap-2">
            <button onclick="startSingleConsolidatedExport()" class="btn custom-btn-dark flex-grow-1">✅ Start Export & Download (CSV)</button>
            <button onclick="runShareSummary()" class="btn custom-btn-success flex-grow-1">📲 Share Selected Batch Summaries</button>
        </div>
    `;
    
    outputDiv.innerHTML = "Select your filters and choose to either **Export (CSV)** or **Share (WhatsApp)**.";
}

/**
 * NEW/MODIFIED: Intermediate function to run the filtering logic and initiate sharing.
 */
function runShareSummary() {
    const { items, filterString } = processExportAndShareSelection();
    if (items && items.length > 0) {
        openWhatsAppShareModalForSelectedBatches(items, filterString);
    }
}

/**
 * NEW/MODIFIED: Filters items based on export form criteria. Returns items and a filter string.
 */
function processExportAndShareSelection() {
    const monthSelect = document.getElementById("modalExportSelect"); 
    const requestedKeys = Array.from(monthSelect.selectedOptions).map(option => option.value);
    const targetTailor = document.getElementById("exportTailorFilter").value;
    const targetPart = document.getElementById("exportPartFilter").value;
    const dateFromStr = document.getElementById("exportDateFrom").value;
    const dateToStr = document.getElementById("exportDateTo").value;
    const outputDiv = document.getElementById("outputDiv");

    if (requestedKeys.length === 0) {
        outputDiv.innerHTML = "❌ Operation failed: No months were selected.";
        return null;
    }
    
    const dateFrom = dateFromStr ? new Date(dateFromStr) : null;
    const dateTo = dateToStr ? new Date(dateToStr) : null;
    if (dateFrom) dateFrom.setHours(0, 0, 0, 0); 
    
    const uniqueFilteredItems = new Set();
    const filterSummary = [];

    // Filter by Month first (efficient)
    const itemsByMonth = allInventory.filter(item => 
        requestedKeys.includes(getMonthYearKey(item.dateOfManufacturing))
    );
    
    // Then filter the stages within those items
    itemsByMonth.forEach(item => {
        if (!item.productionStages) return;
        
        const matchingStages = item.productionStages.filter(stage => {
            let pass = true;
            
            // Tailor Filter
            if (targetTailor && stage.tailorName.toLowerCase() !== targetTailor.toLowerCase()) {
                pass = false;
            }
            
            // Part Filter
            if (targetPart && stage.partName !== targetPart) {
                pass = false;
            }

            // Date Range Filter (DOS)
            if (dateFrom || dateTo) {
                const stageDate = new Date(stage.dateOfSwitching);
                stageDate.setHours(0, 0, 0, 0); 
                
                if (dateFrom && stageDate.valueOf() < dateFrom.valueOf()) {
                    pass = false;
                }
                if (dateTo) {
                    const dateToAdjusted = new Date(dateTo);
                    dateToAdjusted.setHours(23, 59, 59, 999);
                    if (stageDate.valueOf() > dateToAdjusted.valueOf()) {
                        pass = false;
                    }
                }
            }
            return pass;
        });
        
        if (matchingStages.length > 0) {
            uniqueFilteredItems.add(item);
        }
    });

    // --- 2. BUILD FILTER SUMMARY STRING ---
    if (requestedKeys.length > 0) filterSummary.push(`Months: ${requestedKeys.join(', ')}`);
    if (targetTailor) filterSummary.push(`Tailor: ${targetTailor}`);
    if (targetPart) filterSummary.push(`Part: ${targetPart}`);
    if (dateFromStr || dateToStr) filterSummary.push(`DOS: ${dateFromStr || 'Start'} to ${dateToStr || 'End'}`);

    return { 
        items: Array.from(uniqueFilteredItems),
        filterString: filterSummary.join(' | ') 
    };
}


/**
 * MODIFIED: Processes the selection from the inline form and initiates the download.
 * Now uses the results from processExportAndShareSelection but re-applies stage filters for CSV data integrity.
 */
function startSingleConsolidatedExport() {
    const { items, filterString } = processExportAndShareSelection();
    const outputDiv = document.getElementById("outputDiv");
    
    if (!items || items.length === 0) {
        outputDiv.innerHTML = `⚠️ No item stages found matching the selected months/filters to export.`;
        return;
    }
    
    // Recalculate stages and export (This logic is kept for CSV format integrity)
    // We must re-run the stage-level filtering to ensure only relevant stages are exported.
    const monthSelect = document.getElementById("modalExportSelect"); 
    const requestedKeys = Array.from(monthSelect.selectedOptions).map(option => option.value);
    const targetTailor = document.getElementById("exportTailorFilter").value;
    const targetPart = document.getElementById("exportPartFilter").value;
    const dateFromStr = document.getElementById("exportDateFrom").value;
    const dateToStr = document.getElementById("exportDateTo").value;
    
    const dateFrom = dateFromStr ? new Date(dateFromStr) : null;
    const dateTo = dateToStr ? new Date(dateToStr) : null;
    if (dateFrom) dateFrom.setHours(0, 0, 0, 0); 

    
    let csvContent = "Item Name,Total Batch Qty,Tailor Name,Part Completed,Pieces Switched,Rate Per Piece (₹),Total Wage (₹),Date of Switching,Date of Manufacture,Monthly Key\n";
    let totalExportedRows = 0;

    items.forEach(item => { // Iterate over the already filtered list of items
        const itemMonthKey = getMonthYearKey(item.dateOfManufacturing);
        const domDate = item.dateOfManufacturing;
        
        if (!item.productionStages) return; 
        
        const stagesToExport = item.productionStages.filter(stage => {
            let pass = true;
            
            // Re-apply stage filters based on form input
            if (targetTailor && stage.tailorName.toLowerCase() !== targetTailor.toLowerCase()) pass = false;
            if (targetPart && stage.partName !== targetPart) pass = false;
            
            if (dateFrom || dateTo) {
                const stageDate = new Date(stage.dateOfSwitching);
                stageDate.setHours(0, 0, 0, 0); 
                if (dateFrom && stageDate.valueOf() < dateFrom.valueOf()) pass = false;
                if (dateTo) {
                    const dateToAdjusted = new Date(dateTo);
                    dateToAdjusted.setHours(23, 59, 59, 999);
                    if (stageDate.valueOf() > dateToAdjusted.valueOf()) pass = false;
                }
            }
            return pass;
        });

        const safeDomDate = `'${domDate}`; 

        if (stagesToExport.length > 0) {
            totalExportedRows += stagesToExport.length;
            stagesToExport.forEach(stage => {
                const ratePerPiece = stage.ratePerPiece || PART_RATES[stage.partName] || 0;
                const totalRate = stage.totalRate || (stage.piecesSwitched * ratePerPiece);
                const dosDate = stage.dateOfSwitching;
                const safeDosDate = `'${dosDate}`;
                
                csvContent += [
                    `"${item.itemName}"`,
                    item.numberOfPieces,
                    `"${stage.tailorName}"`,
                    `"${stage.partName}"`,
                    stage.piecesSwitched,
                    ratePerPiece.toFixed(2), 
                    totalRate.toFixed(2),
                    safeDosDate,
                    safeDomDate,
                    itemMonthKey
                ].join(',') + "\n";
            });
        } 
    });

    if (totalExportedRows > 0) {
        const monthRange = requestedKeys.length > 1 ? `${requestedKeys[0]}_to_${requestedKeys[requestedKeys.length - 1]}` : requestedKeys[0];
        let filename = `Consolidated_Report_${monthRange}`;
        if (filterString) filename += `_${filterString.replace(/[:\s]+/g, '_').replace(/\|/g, '').trim()}`; 
        filename += `.csv`;
        
        downloadFile(filename, csvContent); 
        
        outputDiv.innerHTML = `✅ Successfully created and downloaded **1 consolidated file** containing **${totalExportedRows} rows** of data. Filter applied: **${filterString || 'None'}**`;
    } else {
        outputDiv.innerHTML = `⚠️ No data found matching the selected months/filters to export.`;
    }
}


// --- REST OF HELPERS (UNCHANGED) ---
function getUniqueTailors() {
    const inventoryTailors = new Set();
    allInventory.forEach(item => { 
        if (!item.productionStages) return; 
        item.productionStages.forEach(stage => { 
            if (stage.tailorName) { inventoryTailors.add(stage.tailorName); } 
        }); 
    });
    const allTailors = new Set([...PREDEFINED_TAILORS, ...Array.from(inventoryTailors)]);
    return Array.from(allTailors).sort((a, b) => a.localeCompare(b));
}
function populateTailorDropdown(selectedTailor = "") {
    const select = document.getElementById("stageTailorName");
    if (!select) return; // Exit if not on the main page
    select.innerHTML = ''; const sortedTailors = getUniqueTailors();
    let defaultOption = document.createElement('option'); defaultOption.value = ""; defaultOption.textContent = "Select Tailor"; defaultOption.disabled = true; defaultOption.selected = selectedTailor === ""; select.appendChild(defaultOption);
    sortedTailors.forEach(tailor => {
        let option = document.createElement('option'); option.value = tailor; option.textContent = tailor;
        if (tailor === selectedTailor) { option.selected = true; } select.appendChild(option);
    });
    let addOption = document.createElement('option'); addOption.value = ADD_NEW_TAILOR_OPTION; addOption.textContent = ADD_NEW_TAILOR_OPTION; select.appendChild(addOption);
}
function checkNewTailorOption(value) {
    if (value === ADD_NEW_TAILOR_OPTION) {
        let newTailorName = prompt("Enter the name of the new tailor:").trim();
        if (newTailorName) {
            if (!PREDEFINED_TAILORS.includes(newTailorName)) { PREDEFINED_TAILORS.push(newTailorName); }
            populateTailorDropdown(newTailorName); document.getElementById("outputDiv").innerHTML = `✅ New Tailor **${newTailorName}** added and selected.`;
        } else { populateTailorDropdown(document.getElementById("stageTailorName").value); document.getElementById("outputDiv").innerHTML = `⚠️ Adding new tailor cancelled.`; }
    }
}
function populatePartDropdown(selectedPart = "") {
    const select = document.getElementById("stagePartName");
    if (!select) return; // Exit if not on the main page
    select.innerHTML = '';
    let defaultOption = document.createElement('option'); defaultOption.value = ""; defaultOption.textContent = "Select Part (Rate: N/A)"; defaultOption.disabled = true; defaultOption.selected = selectedPart === ""; select.appendChild(defaultOption);
    PART_OPTIONS.forEach(part => {
        let option = document.createElement('option'); const rate = PART_RATES[part] ? ` (Rate: ₹${PART_RATES[part].toFixed(2)})` : "";
        option.value = part; option.textContent = part + rate; if (part === selectedPart) { option.selected = true; } select.appendChild(option);
    });
    let addOption = document.createElement('option'); addOption.value = ADD_NEW_PART_OPTION; addOption.textContent = ADD_NEW_PART_OPTION; select.appendChild(addOption);
}
function checkNewPartOption(value) {
    if (value === ADD_NEW_PART_OPTION) {
        let newPartName = prompt("Enter the name of the new garment part (e.g., Pocket Flap):").trim();
        if (newPartName) {
            let rateStr = prompt(`Enter the rate per piece for **${newPartName}** (e.g., 2.5):`);
            let rate = parseFloat(rateStr);
            if (isNaN(rate) || rate < 0) { alert("Invalid or missing rate. Part addition cancelled."); populatePartDropdown(document.getElementById("stagePartName").value); return; }
            if (!PART_OPTIONS.includes(newPartName)) { PART_OPTIONS.push(newPartName); }
            PART_RATES[newPartName] = rate; localStorage.setItem("partRates", JSON.stringify(PART_RATES)); // Keep rates in local storage for quick access
            populatePartDropdown(newPartName); document.getElementById("outputDiv").innerHTML = `✅ New Part **${newPartName}** (Rate: ₹${rate.toFixed(2)}) added and selected.`;
        } else { populatePartDropdown(document.getElementById("stagePartName").value); document.getElementById("outputDiv").innerHTML = `⚠️ Adding new part cancelled.`; }
    }
}
async function resetForm() {
    const itemNameInput = document.getElementById("itemNameInput");
    if (itemNameInput) itemNameInput.value = "";
    const numberOfPieces = document.getElementById("numberOfPieces");
    if (numberOfPieces) numberOfPieces.value = "";
    const dateOfManufacturing = document.getElementById("dateOfManufacturing");
    if (dateOfManufacturing) dateOfManufacturing.value = "";
    const garmentType = document.getElementById("garmentType");
    if (garmentType) garmentType.value = "Shirt"; 
    
    const fetchResult = await fetchDataFromBackend();
    if (fetchResult.error) return; 
    allInventory = fetchResult;
    
    populateItemDropdown(); populateTailorDropdown(); populatePartDropdown(); 
    const stagePiecesSwitched = document.getElementById("stagePiecesSwitched");
    if (stagePiecesSwitched) stagePiecesSwitched.value = "";
    const stageDOS = document.getElementById("stageDOS");
    if (stageDOS) stageDOS.value = "";
    const stageTotalRate = document.getElementById("stageTotalRate");
    if (stageTotalRate) stageTotalRate.value = "0.00"; 
    
    const availabilityFeedback = document.getElementById("availabilityFeedback");
    if (availabilityFeedback) availabilityFeedback.innerHTML = "";
    
    const outputDiv = document.getElementById("outputDiv");
    if (outputDiv) {
        const statusMessage = allInventory.length > 0 
            ? "Form has been reset. Ready for new shirt entry." 
            : "Form reset. Inventory is empty. Please create a new item.";
        outputDiv.innerHTML = statusMessage;
    }
    // Clear item summary when resetting the main page
    const summaryContainer = document.getElementById("item-summary-container");
    if (summaryContainer) summaryContainer.innerHTML = '';
}
async function listItemsByCompletionStatus() {
    // Retained for backward compatibility if buttons are used, but primarily driven by page load now.
    window.location.href = 'reports/completion-status.html';
}

async function listAllItems() {
    window.location.href = 'reports/list-all.html';
}

async function listItemsMissingPart() {
    window.location.href = 'reports/missing-parts.html';
}

async function listItemsAfterDate() {
    window.location.href = 'reports/dom-filter.html';
}

async function listItemsByTailor() {
    window.location.href = 'reports/tailor-wages.html';
}

// NOTE: All modal functions (openTailorReportWindow, generatePrintReport) are kept for export and details page logic, 
// or deprecated/replaced by the *OnPage versions above.

// --- MODAL HELPER ---
function closeModal(modalId) {
    // Check if it's a standard Bootstrap modal (like reportSelectionModal)
    if (modalId === 'reportSelectionModal') {
        const modalElement = document.getElementById(modalId);
        // Ensure bootstrap.Modal is available and instance exists before calling hide
        const modalInstance = bootstrap.Modal.getInstance(modalElement); 
        if (modalInstance) {
            modalInstance.hide();
        }
    } else {
        // Use custom logic for dynamically created modals (domModal, exportModal)
        document.getElementById(modalId).style.display = "none";
    }

    // Reset the domModal content to default state if it was the one closed
    if (modalId === 'domModal') {
        const modalContent = document.getElementById("domModal").querySelector('.modal-content-custom');
        modalContent.innerHTML = defaultDomModalContent;
    }
}
// --- END MODAL HELPER ---


// --- DOM INITIALIZATION ---
document.addEventListener("DOMContentLoaded", async () => {
    const outputDiv = document.getElementById("outputDiv");
    
    // Check if on a report page (look for the unique /reports/ path)
    const isOnReportPage = window.location.pathname.includes('/reports/');

    // Only set initial loading message on the main page
    if (!isOnReportPage && outputDiv) {
        outputDiv.innerHTML = "System loading... Attempting connection to API server...";
    }
    
    const fetchResult = await fetchDataFromBackend(); 
    
    if (fetchResult && fetchResult.error) {
        allInventory = [];
        populateItemDropdown();
        return; 
    }
    
    allInventory = fetchResult; 
    
    // --- MAIN PAGE INITIALIZATION ---
    if (!isOnReportPage) {
        PART_OPTIONS = Object.keys(PART_RATES);
        populateItemDropdown(); 
        populateTailorDropdown(); 
        populatePartDropdown();
        
        if (allInventory.length === 0) {
            if(outputDiv) outputDiv.innerHTML = "⚠️ **SUCCESSFULLY CONNECTED TO API, BUT DATABASE IS EMPTY.** Please use the top form to create your first Item/Batch.";
        } else {
            if(outputDiv) outputDiv.innerHTML = `✅ **System Ready.** Loaded **${allInventory.length}** item batches from the database.`;
        }
    } else {
        // --- REPORT PAGE INITIALIZATION ---
        // Determine which report page loaded and run the correct function
        const path = window.location.pathname;

        if (path.includes('batch-details.html')) {
            listDetailedBatchBreakdown();
        } else if (path.includes('list-all.html')) {
            openMonthSelectionForReportPage();
        } else if (path.includes('tailor-wages.html')) {
            openTailorReportWindowOnPage();
        } else if (path.includes('missing-parts.html')) {
            openMissingPartSelectionOnPage();
        } else if (path.includes('completion-status.html')) {
            listAllCompletionReportsOnPage();
        } else if (path.includes('dom-filter.html')) {
            openDOMFilterOnPage();
        } else if (path.includes('export-data.html')) {
            openExportPage(); 
        } else if (path.includes('deleted-items.html')) { // <--- ADDED THIS CHECK
            listDeletedItemsReportOnPage();
        }
    }
});