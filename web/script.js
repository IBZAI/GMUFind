const reportForm = document.querySelector(".report-form");
const itemsContainer = document.getElementById("items-container");
//The items currently shown on Browse Items (after search and filters), sent to the AI as context
let currentMatches = [];

//Handles submitting a found item
if(reportForm)
    {
    reportForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        const photoInput = document.getElementById("item-photo");
        const photo = photoInput.files[0];
        //Collects the information from the form itself
        const item = {
            type: document.getElementById("item-type").value,
            description: document.getElementById("item-desc").value,
            date: document.getElementById("item-date").value,
            location: document.getElementById("item-location").value,
            holdingLocation: document.getElementById("holding-location").value,
            photo: ""
        };

        //The reported item is sent to the Express server
        async function saveItem(){
            try {
                const response=await fetch("/api/items", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(item)
                });

                //The item is redirected if it was submitted successfully
                if(response.ok)
                {
                    window.location.href="index.html";
                } else {
                    const error=await response.json();
                    alert(error.error||"Could not submit the item.");
                }
            } catch (error) {
                alert("Could not connect to the server.");
            }
        }

        //Reads the uploaded photo if one was actually selected
        if (photo) {
            const reader = new FileReader();
            reader.onload = async function() {
                item.photo = reader.result;
                await saveItem(item);
            };
            reader.readAsDataURL(photo);
        } else {
            await saveItem(item);
        }
    });
}


//Displays submitted items on the Browse Items page, loaded from GET /api/items
if(itemsContainer)
    {
    //Gets the filter button and filter options
    const filterButton = document.getElementById("filter-button");
    const filterOptions = document.getElementById("filter-options");

    //Shows or hides the filter options when the button is clicked
    filterButton.addEventListener("click", function() {
        filterOptions.hidden = !filterOptions.hidden;
        filterButton.setAttribute("aria-expanded", !filterOptions.hidden);
    });

    setUpAiAssistant();
    loadItems();
}

//Asks the ItemService for the items, then renders them (or a status message)
async function loadItems() {
    showMessage("Loading items...");

    try {
        const items = await ItemService.getItems();

        if (items.length === 0) {
            showMessage("No items have been reported yet.");
            return;
        }

        const searchInput = document.getElementById("item-search");

        //Gets the two filter dropdowns and the clear button
        const typeFilter = document.getElementById("filter-type");
        const locationFilter = document.getElementById("filter-location");
        const clearFilters = document.getElementById("clear-filters");
        //Fills the dropdowns using the reported items
        populateFilters(items);
        //Updates the results when the user searches
        searchInput.addEventListener("input", () => updateResults(items));

        //Updates the results when either filter is changed
        typeFilter.addEventListener("change", () => updateResults(items));
        locationFilter.addEventListener("change", () => updateResults(items));
        //Resets both filters when Clear Filters is clicked
        clearFilters.addEventListener("click", function() {
            typeFilter.value = "";
            locationFilter.value = "";
            updateResults(items);
        });

        updateResults(items);
    } catch (error) {
        console.error(error);
        showMessage("Could not load items. Make sure the server is running and refresh the page.");
    }
}

//Fills the filter dropdowns with available item types and locations
function populateFilters(items) {
    const typeFilter = document.getElementById("filter-type");
    const locationFilter = document.getElementById("filter-location");
    //Stores the available types and locations
    const types = [];
    const locations = [];
    //Goes through every reported item
    items.forEach(function(item) {
        //Adds the item type if it is not already in the array
        if (!types.includes(item.type)) {
            types.push(item.type);
        }

        //Adds the location if it is not already in the array
        if (!locations.includes(item.location)) {
            locations.push(item.location);
        }
    });
    //Sorts the options alphabetically
    types.sort();
    locations.sort();
    //Adds each item type to the type dropdown
    types.forEach(function(type) {
        const option = document.createElement("option");
        option.value = type;
        option.textContent = type;
        typeFilter.appendChild(option);
    });
    //Adds each location to the location dropdown
    locations.forEach(function(location) {
        const option = document.createElement("option");
        option.value = location;
        option.textContent = location;
        locationFilter.appendChild(option);
    });
}

//Updates the displayed items based on the search and selected filters
function updateResults(items) {
    const keyword = document.getElementById("item-search").value.trim().toLowerCase();
    //Gets the selected item type and location
    const selectedType = document.getElementById("filter-type").value;
    const selectedLocation = document.getElementById("filter-location").value;
    //Checks each item against the search and filters
    const matches = items.filter(function(item) {
        //Checks if the item matches the keyword search
        const matchesKeyword = item.type.toLowerCase().includes(keyword) ||
            item.description.toLowerCase().includes(keyword);
        //Checks if the item matches the selected type
        const matchesType = selectedType === "" || item.type === selectedType;
        //Checks if the item matches the selected location
        const matchesLocation = selectedLocation === "" || item.location === selectedLocation;
        //Only displays items that match all active conditions
        return matchesKeyword && matchesType && matchesLocation;
    });
    currentMatches = matches;

    if (matches.length === 0) {
        showMessage("No matching items.");
        return;
    }
    itemsContainer.replaceChildren();
    matches.forEach(renderItemCard);
}

//Replaces the item list with a single status message
function showMessage(text) {
    const message = document.createElement("p");
    message.className = "items-message";
    message.textContent = text;
    itemsContainer.replaceChildren(message);
}

//Builds one item card and adds it to the Browse Items page
function renderItemCard(item)
    {
        const card = document.createElement("div");
        card.className = "item-card";

        const heading = document.createElement("h2");
        heading.textContent = item.type;
        card.appendChild(heading);

        //Displays the uploaded photo
        if (item.photo)
        {
            const image = document.createElement("img");
            image.src = item.photo;
            image.alt = "Found item";
            card.appendChild(image);
        }

        //Displays the item details
        const details=[
            ["Description", item.description],
            ["Date Found", item.date],
            ["Location Found", item.location],
            ["Location Held", item.holdingLocation]
        ];

        details.forEach(function(detail) {
            const paragraph=document.createElement("p");
            const label=document.createElement("strong");

            label.textContent=detail[0] + ": ";
            paragraph.appendChild(label);
            paragraph.appendChild(document.createTextNode(detail[1]));

            card.appendChild(paragraph);
        });

        //AI assistance indicator: asks about this one item
        const askButton = document.createElement("button");
        askButton.type = "button";
        askButton.className = "ask-ai-button";
        askButton.setAttribute("aria-haspopup", "dialog");
        askButton.textContent = "✨ Ask AI about this item";
        askButton.addEventListener("click", function() {
            openAiDialog({
                label: "Asking about: " + item.type + " found at " + item.location,
                context: {
                    page: "Browse Items - item card",
                    askedAbout: "One found item the student clicked on",
                    items: [toAiItem(item)]
                },
                suggestions: [
                    "How do I get this item back?",
                    "What details should I give to prove this item is mine?"
                ]
            });
        });
        card.appendChild(askButton);

        itemsContainer.appendChild(card);
}

/*----------------------------------------------*/
/* AI assistance (Patriot AI) */

//Tracks the latest question so an old answer never overwrites a newer one
let aiRequestId = 0;
let aiContext = null;

//Keeps only the item details the AI needs (photos are left out)
function toAiItem(item) {
    return {
        type: item.type,
        description: item.description,
        date: item.date,
        location: item.location,
        holdingLocation: item.holdingLocation
    };
}

//Connects the search-row "Ask AI" button and the pop-up's form
function setUpAiAssistant() {
    const dialog = document.getElementById("ai-dialog");
    const searchAskButton = document.getElementById("ask-ai-search");
    if (!dialog || !searchAskButton) {
        return;
    }

    //Asks about every item currently shown, plus the active search and filters
    searchAskButton.addEventListener("click", function() {
        const searchText = document.getElementById("item-search").value.trim();
        const typeFilter = document.getElementById("filter-type").value;
        const locationFilter = document.getElementById("filter-location").value;

        openAiDialog({
            label: "Asking about the " + currentMatches.length + " item(s) currently shown",
            context: {
                page: "Browse Items - search results",
                askedAbout: "All found items currently shown after the student's search and filters",
                searchText: searchText,
                filters: { type: typeFilter, location: locationFilter },
                items: currentMatches.map(toAiItem)
            },
            suggestions: [
                "I lost a blue water bottle near the library. Which of these items could be mine?"
            ]
        });
    });

    document.getElementById("ai-close").addEventListener("click", function() {
        dialog.close();
    });

    //Closes the pop-up when the dark backdrop around it is clicked
    dialog.addEventListener("click", function(event) {
        if (event.target === dialog) {
            dialog.close();
        }
    });

    document.getElementById("ai-form").addEventListener("submit", function(event) {
        event.preventDefault();
        askAi();
    });
}

//Opens the pop-up for one indicator, with its context and suggested questions
function openAiDialog(options) {
    const dialog = document.getElementById("ai-dialog");
    const suggestions = document.getElementById("ai-suggestions");
    const questionInput = document.getElementById("ai-question");

    aiRequestId++;
    aiContext = options.context;
    document.getElementById("ai-context-label").textContent = options.label;
    document.getElementById("ai-answer").value = "";
    document.getElementById("ai-submit").disabled = false;
    questionInput.value = "";

    //Clicking a suggestion fills in the question box
    suggestions.replaceChildren();
    options.suggestions.forEach(function(text) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "ai-suggestion";
        chip.textContent = text;
        chip.addEventListener("click", function() {
            questionInput.value = text;
            questionInput.focus();
        });
        suggestions.appendChild(chip);
    });

    dialog.showModal();
    questionInput.focus();
}

//Sends the question and context to the server and shows the answer in the pop-up
async function askAi() {
    const question = document.getElementById("ai-question").value.trim();
    const answerBox = document.getElementById("ai-answer");
    const submitButton = document.getElementById("ai-submit");
    if (question === "") {
        return;
    }

    const requestId = ++aiRequestId;
    submitButton.disabled = true;
    answerBox.value = "Thinking...";

    try {
        const answer = await AIService.ask(question, aiContext);
        if (requestId === aiRequestId) {
            answerBox.value = answer;
        }
    } catch (error) {
        if (requestId === aiRequestId) {
            answerBox.value = error.message || "Could not reach the AI assistant.";
        }
    } finally {
        if (requestId === aiRequestId) {
            submitButton.disabled = false;
        }
    }
}