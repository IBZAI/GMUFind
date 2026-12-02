const reportForm = document.querySelector(".report-form");
const itemsContainer = document.getElementById("items-container");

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

        itemsContainer.appendChild(card);
}