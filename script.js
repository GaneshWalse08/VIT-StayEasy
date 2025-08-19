// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyDqHK0GBIuEL2My52I-9VhGscULKhpiAU8",
  authDomain: "vit-stayeasy-a2908.firebaseapp.com",
  databaseURL: "",
  projectId: "vit-stayeasy-a2908",
  storageBucket: "vit-stayeasy-a2908.firebasestorage.app",
  messagingSenderId: "939555847504",
  appId: "1:939555847504:web:c0521ce5512d21fcbbc055",
  measurementId: "G-NF4JQJ4HV2",
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// ImgBB API Key
const IMGBB_API_KEY = "a2ba3e4912f96dbeaf1dbe7c8bef1894";

// Global Variables
let currentUser = null;
let selectedFiles = [];
let currentRatingItem = null;
let currentRatingType = "";
let propertyImageUrls = [];
let foodImageUrls = [];

// Navigation Functions
// This hides all pages and shows only the one you want, based on the ID (like browse, dashboard, etc.).

function showPage(pageId) {
  const pages = document.querySelectorAll(".page");
  pages.forEach((page) => page.classList.remove("active"));
  document.getElementById(pageId).classList.add("active");

  // Load content based on page
  if (pageId === "browse") {
    loadProperties();
  } else if (pageId === "food") {
    loadFoodFacilities();
  }
}

// Shows the correct dashboard screen (either owner or student)
function showDashboard() {
  if (currentUser && currentUser.role === "owner") {
    showPage("ownerDashboard");
    loadOwnerProperties();
    loadOwnerFood();
    loadPendingBookingsForOwner(); // <- load booking approvals
  } else {
    showPage("studentDashboard");
    loadStudentRatings();
  }
}

// Authentication Functions

//  This watches if someone is logged in or not. If yes, it loads their info and shows the right dashboard.

auth.onAuthStateChanged(async (user) => {
  if (user) {
    // User is signed in
    const userDoc = await db.collection("users").doc(user.uid).get();
    if (userDoc.exists) {
      currentUser = { uid: user.uid, ...userDoc.data() };
      updateUserInterface();

      // Show dashboard if coming from login/register
      if (
        ["login", "register"].includes(
          document.querySelector(".page.active").id
        )
      ) {
        showDashboard();
      }
    }
  } else {
    // User is signed out
    currentUser = null;
    updateUserInterface();

    // If on a protected page, redirect to home
    if (
      ["ownerDashboard", "studentDashboard"].includes(
        document.querySelector(".page.active").id
      )
    ) {
      showPage("home");
    }
  }
});

function updateUserInterface() {
  const authButtons = document.getElementById("authButtons");
  const userMenu = document.getElementById("userMenu");
  const welcomeText = document.getElementById("welcomeText");
  const dashboardBtn = document.getElementById("dashboardBtn");

  if (currentUser) {
    // Hide login/register buttons and show user options (like “Logout”, “Dashboard”).
    authButtons.style.display = "none";
    userMenu.style.display = "flex";
    userMenu.style.gap = "10px";
    userMenu.style.alignItems = "center";
    welcomeText.textContent = `Hi, ${currentUser.name.split(" ")[0]}!`;
    dashboardBtn.textContent =
      currentUser.role === "owner" ? "Dashboard" : "My Reviews";
  } else {
    //  Show the login/register buttons again, hide user menu.
    authButtons.style.display = "flex";
    userMenu.style.display = "none";
  }
}

// Form Submissions
// This code creates a user account in Firebase and saves user info (name, phone, etc.) in the Firestore database.

document
  .getElementById("registerForm")
  .addEventListener("submit", async (e) => {
    e.preventDefault(); //stops from reloding the page

    const name = document.getElementById("registerName").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const phone = document.getElementById("registerPhone").value.trim();
    const role = document.getElementById("registerRole").value;
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById(
      "registerConfirmPassword"
    ).value;

    if (password !== confirmPassword) {
      showMessage("Passwords do not match!", "error");
      return;
    }

    try {
      showLoading();

      // Create user account
      const userCredential = await auth.createUserWithEmailAndPassword(
        email,
        password
      );
      const user = userCredential.user;

      // Save user data to Firestore
      await db.collection("users").doc(user.uid).set({
        name: name,
        email: email,
        phone: phone,
        role: role,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });

      hideLoading();
      showMessage(
        "Registration successful! Welcome to VIT STAYEASY!",
        "success"
      );
    } catch (error) {
      hideLoading();
      showMessage(error.message, "error");
    }
  });

// login form is submitted
document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  try {
    showLoading();
    await auth.signInWithEmailAndPassword(email, password);
    hideLoading();
    showMessage("Login successful! Welcome back!", "success");
  } catch (error) {
    hideLoading();
    showMessage(error.message, "error");
  }
});

function logout() {
  auth.signOut();
  showPage("home");
  showMessage("Logged out successfully!", "success");
}

// Image Upload Functions
function setupImageUpload(inputId, previewId, urlsArray) {
  const input = document.getElementById(inputId);
  const previewGrid = document.getElementById(previewId);
  const uploadArea = input.closest(".upload-area");

  input.addEventListener("change", (e) => {
    handleImageSelect(e.target.files, previewGrid, urlsArray);
  });

  // Drag and drop functionality
  uploadArea.addEventListener("dragover", (e) => {
    e.preventDefault();
    uploadArea.classList.add("dragover");
  });

  uploadArea.addEventListener("dragleave", (e) => {
    e.preventDefault();
    uploadArea.classList.remove("dragover");
  });

  uploadArea.addEventListener("drop", (e) => {
    e.preventDefault();
    uploadArea.classList.remove("dragover");
    handleImageSelect(e.dataTransfer.files, previewGrid, urlsArray);
  });
}

function handleImageSelect(files, previewGrid, urlsArray) {
  if (!files || files.length === 0) return;

  Array.from(files).forEach((file) => {
    if (validateImage(file)) {
      displayImagePreview(file, previewGrid, urlsArray);
    }
  });
}

function validateImage(file) {
  const maxSize = 32 * 1024 * 1024; // 32MB
  const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    showMessage(
      `Invalid file type: ${file.name}. Only JPG, PNG, GIF, and WebP are allowed.`,
      "error"
    );
    return false;
  }

  if (file.size > maxSize) {
    showMessage(`File too large: ${file.name}. Maximum size is 32MB.`, "error");
    return false;
  }

  return true;
}

// creates a div for image preview
function displayImagePreview(file, previewGrid, urlsArray) {
  const previewItem = document.createElement("div");
  previewItem.className = "preview-item";

  const img = document.createElement("img");
  img.src = URL.createObjectURL(file);

  // remove button
  const removeBtn = document.createElement("button");
  removeBtn.className = "remove-btn";
  removeBtn.innerHTML = "&times;";
  removeBtn.onclick = (e) => {
    e.stopPropagation();
    previewItem.remove();
    const index = urlsArray.findIndex((item) => item.file === file);
    if (index > -1) {
      urlsArray.splice(index, 1);
    }
  };

  previewItem.appendChild(img);
  previewItem.appendChild(removeBtn);
  previewGrid.appendChild(previewItem);

  // Store file to array for later upload
  urlsArray.push({ file: file, url: null });
}

// This uploads selected images to ImgBB (image hosting service) and gets the image link.

async function uploadImages(urlsArray) {
  const uploadedUrls = [];

  for (let i = 0; i < urlsArray.length; i++) {
    const item = urlsArray[i];
    if (item.file && !item.url) {
      try {
        const formData = new FormData();
        formData.append("image", item.file);

        const response = await fetch(
          `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`,
          {
            method: "POST",
            body: formData,
          }
        );

        const data = await response.json(); //convert responses into json

        if (data.success) {
          item.url = data.data.url;
          uploadedUrls.push(data.data.url);
        } else {
          console.error("Image upload failed:", data);
        }
      } catch (error) {
        console.error("Upload failed for image:", error);
      }
    } else if (item.url) {
      uploadedUrls.push(item.url);
    }
  }

  return uploadedUrls;
}

// Property Functions
function showAddPropertyForm() {
  document.getElementById("addPropertyModal").style.display = "block";
  setupImageUpload("propertyImages", "propertyPreviewGrid", propertyImageUrls);
}

// This lets the owner submit new properties with images and details. Same for food facilities.

document
  .getElementById("addPropertyForm")
  .addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!currentUser || currentUser.role !== "owner") {
      showMessage("Only owners can add properties!", "error");
      return;
    }

    try {
      showLoading();

      // Upload images first
      const imageUrls = await uploadImages(propertyImageUrls);

      if (imageUrls.length === 0) {
        showMessage(
          "Please upload at least one image of your property",
          "error"
        );
        hideLoading();
        return;
      }

      // Get form data
      const propertyData = {
        ownerId: currentUser.uid,
        title: document.getElementById("propertyTitle").value.trim(),
        type: document.getElementById("propertyType").value,
        description: document
          .getElementById("propertyDescription")
          .value.trim(),
        address: document.getElementById("propertyAddress").value.trim(),
        rent: parseInt(document.getElementById("propertyRent").value),
        amenities: document
          .getElementById("propertyAmenities")
          .value.split(",")
          .map((a) => a.trim())
          .filter((a) => a),
        contact: document.getElementById("propertyContact").value.trim(),
        images: imageUrls,
        averageRating: 0,
        totalRatings: 0,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      };

      // Save to Firestore
      await db.collection("properties").add(propertyData);

      hideLoading();
      showMessage("Property added successfully!", "success");
      closeModal("addPropertyModal");
      document.getElementById("addPropertyForm").reset();
      document.getElementById("propertyPreviewGrid").innerHTML = "";
      propertyImageUrls = [];
      loadProperties(); // Reload properties list
      loadOwnerProperties(); // Reload owner's properties
    } catch (error) {
      hideLoading();
      showMessage("Error adding property: " + error.message, "error");
    }
  });

// Food Functions
function showAddFoodForm() {
  document.getElementById("addFoodModal").style.display = "block";
  setupImageUpload("foodImages", "foodPreviewGrid", foodImageUrls);
}

document.getElementById("addFoodForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!currentUser || currentUser.role !== "owner") {
    showMessage("Only owners can add food facilities!", "error");
    return;
  }

  try {
    showLoading();

    // Upload images first
    const imageUrls = await uploadImages(foodImageUrls);

    if (imageUrls.length === 0) {
      showMessage(
        "Please upload at least one image of your food facility",
        "error"
      );
      hideLoading();
      return;
    }

    // Get form data
    const foodData = {
      ownerId: currentUser.uid,
      name: document.getElementById("foodName").value.trim(),
      type: document.getElementById("foodFacilityType").value,
      description: document.getElementById("foodDescription").value.trim(),
      address: document.getElementById("foodAddress").value.trim(),
      menu: document.getElementById("foodMenu").value.trim(),
      pricing: document.getElementById("foodPricing").value.trim(),
      contact: document.getElementById("foodContact").value.trim(),
      images: imageUrls,
      averageRating: 0,
      totalRatings: 0,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    };

    // Save to Firestore
    await db.collection("food_facilities").add(foodData);

    hideLoading();
    showMessage("Food facility added successfully!", "success");
    closeModal("addFoodModal");
    document.getElementById("addFoodForm").reset();
    document.getElementById("foodPreviewGrid").innerHTML = "";
    foodImageUrls = [];
    loadFoodFacilities(); // Reload food facilities list
    loadOwnerFood(); // Reload owner's food facilities
  } catch (error) {
    hideLoading();
    showMessage("Error adding food facility: " + error.message, "error");
  }
});

// Load Functions
async function loadProperties() {
  const propertiesGrid = document.getElementById("propertiesGrid");
  const loading = document.getElementById("propertiesLoading");
  const noProperties = document.getElementById("noProperties");

  loading.style.display = "block";
  propertiesGrid.innerHTML = "";
  noProperties.style.display = "none";

  try {
    let query = db.collection("properties").orderBy("createdAt", "desc");

    // Apply filters if they exist
    const typeFilter = document.getElementById("typeFilter").value;
    const rentFilter = document.getElementById("rentFilter").value;
    const ratingFilter = parseInt(
      document.getElementById("ratingFilter").value
    );

    if (typeFilter) {
      query = query.where("type", "==", typeFilter);
    }

    const snapshot = await query.get();
    let properties = [];
    snapshot.forEach((doc) => {
      const data = doc.data();
      if (!rentFilter || data.rent <= parseInt(rentFilter)) {
        properties.push({ id: doc.id, ...data });
      }
    });
    // Apply rating filter client-side if needed
    if (ratingFilter > 0) {
      properties = properties.filter((p) => p.averageRating >= ratingFilter);
    }

    if (properties.length === 0) {
      noProperties.style.display = "block";
    } else {
      displayProperties(properties);
    }
  } catch (error) {
    showMessage("Error loading properties: " + error.message, "error");
  } finally {
    loading.style.display = "none";
  }
}

async function loadFoodFacilities() {
  const foodGrid = document.getElementById("foodGrid");
  const loading = document.getElementById("foodLoading");
  const noFood = document.getElementById("noFood");

  loading.style.display = "block";
  foodGrid.innerHTML = "";
  noFood.style.display = "none";

  try {
    let query = db.collection("food_facilities").orderBy("createdAt", "desc");

    // Apply filters if they exist
    const typeFilter = document.getElementById("foodTypeFilter").value;
    const ratingFilter = parseInt(
      document.getElementById("foodRatingFilter").value
    );

    if (typeFilter) {
      query = query.where("type", "==", typeFilter);
    }

    const snapshot = await query.get();
    let foodFacilities = [];

    snapshot.forEach((doc) => {
      foodFacilities.push({ id: doc.id, ...doc.data() });
    });

    // Apply rating filter client-side if needed
    if (ratingFilter > 0) {
      foodFacilities = foodFacilities.filter(
        (f) => f.averageRating >= ratingFilter
      );
    }

    if (foodFacilities.length === 0) {
      noFood.style.display = "block";
    } else {
      displayFoodFacilities(foodFacilities);
    }
  } catch (error) {
    showMessage("Error loading food facilities: " + error.message, "error");
  } finally {
    loading.style.display = "none";
  }
}

async function loadOwnerProperties() {
  if (!currentUser || currentUser.role !== "owner") return;

  const ownerPropertiesGrid = document.getElementById("ownerPropertiesGrid");
  const noOwnerProperties = document.getElementById("noOwnerProperties");

  ownerPropertiesGrid.innerHTML = "";
  noOwnerProperties.style.display = "none";

  try {
    const snapshot = await db
      .collection("properties")
      .where("ownerId", "==", currentUser.uid)
      .orderBy("createdAt", "desc")
      .get();

    const properties = [];
    snapshot.forEach((doc) => {
      properties.push({ id: doc.id, ...doc.data() });
    });

    if (properties.length === 0) {
      noOwnerProperties.style.display = "block";
    } else {
      displayOwnerProperties(properties);
    }
  } catch (error) {
    showMessage("Error loading your properties: " + error.message, "error");
  }
}

async function loadOwnerFood() {
  if (!currentUser || currentUser.role !== "owner") return;

  const ownerFoodGrid = document.getElementById("ownerFoodGrid");
  const noOwnerFood = document.getElementById("noOwnerFood");

  ownerFoodGrid.innerHTML = "";
  noOwnerFood.style.display = "none";

  try {
    const snapshot = await db
      .collection("food_facilities")
      .where("ownerId", "==", currentUser.uid)
      .orderBy("createdAt", "desc")
      .get();

    const foodFacilities = [];
    snapshot.forEach((doc) => {
      foodFacilities.push({ id: doc.id, ...doc.data() });
    });

    if (foodFacilities.length === 0) {
      noOwnerFood.style.display = "block";
    } else {
      displayOwnerFood(foodFacilities);
    }
  } catch (error) {
    showMessage(
      "Error loading your food facilities: " + error.message,
      "error"
    );
  }
}

// Display Functions
//  This shows all properties in a beautiful card format, with image, title, rent, rating, and buttons.
function displayProperties(properties) {
  const propertiesGrid = document.getElementById("propertiesGrid");

  propertiesGrid.innerHTML = properties
    .map(
      (property) => `
                <div class="card">
                    <img src="${
                      property.images && property.images[0]
                        ? property.images[0]
                        : "https://via.placeholder.com/350x220?text=No+Image"
                    }" 
                         alt="${property.title}" class="card-image">
                    <div class="card-content">
                        <span class="card-type">${property.type.toUpperCase()}</span>
                        <h3 class="card-title">${property.title}</h3>
                        <div class="card-details">
                            <p><i class="fas fa-rupee-sign"></i> <strong>Rent:</strong> ₹${property.rent.toLocaleString()}/month</p>
                            <p><i class="fas fa-map-marker-alt"></i> ${property.address.substring(
                              0,
                              50
                            )}${property.address.length > 50 ? "..." : ""}</p>
                            <p><i class="fas fa-phone"></i> ${
                              property.contact
                            }</p>
                        </div>
                        <div class="rating">
                            <span class="stars">${generateStars(
                              property.averageRating
                            )}</span>
                            <span class="review-count">(${
                              property.totalRatings
                            } reviews)</span>
                        </div>
                        <div class="card-actions">
${
  currentUser && currentUser.role === "student"
    ? `<button class='btn-small success' onclick="bookFacility('${property.id}', 'property')"><i class='fas fa-calendar-check'></i> Book Now</button>`
    : ""
}
                            <button class="btn-small" onclick="showPropertyDetails('${
                              property.id
                            }')">
                                <i class="fas fa-eye"></i> View Details
                            </button>
                            ${
                              currentUser && currentUser.role === "student"
                                ? `<button class="btn-small outline" onclick="showRatingModal('${property.id}', 'property')">
                                    <i class="fas fa-star"></i> Rate
                                </button>`
                                : ""
                            }
                        </div>
                    </div>
                </div>
            `
    )
    .join("");
}

function displayFoodFacilities(foodFacilities) {
  const foodGrid = document.getElementById("foodGrid");

  foodGrid.innerHTML = foodFacilities
    .map(
      (food) => `
                <div class="card">
                    <img src="${
                      food.images && food.images[0]
                        ? food.images[0]
                        : "https://via.placeholder.com/350x220?text=No+Image"
                    }" 
                         alt="${food.name}" class="card-image">
                    <div class="card-content">
                        <span class="card-type">${food.type.toUpperCase()}</span>
                        <h3 class="card-title">${food.name}</h3>
                        <div class="card-details">
                            <p><i class="fas fa-tag"></i> <strong>Pricing:</strong> ${
                              food.pricing
                            }</p>
                            <p><i class="fas fa-map-marker-alt"></i> ${food.address.substring(
                              0,
                              50
                            )}${food.address.length > 50 ? "..." : ""}</p>
                            <p><i class="fas fa-phone"></i> ${food.contact}</p>
                        </div>
                        <div class="rating">
                            <span class="stars">${generateStars(
                              food.averageRating
                            )}</span>
                            <span class="review-count">(${
                              food.totalRatings
                            } reviews)</span>
                        </div>
                        <div class="card-actions">
${
  currentUser && currentUser.role === "student"
    ? `<button class='btn-small success' onclick="bookFacility('${food.id}', 'food')"><i class='fas fa-calendar-check'></i> Book Now</button>`
    : ""
}
                            <button class="btn-small" onclick="showFoodDetails('${
                              food.id
                            }')">
                                <i class="fas fa-eye"></i> View Details
                            </button>
                            ${
                              currentUser && currentUser.role === "student"
                                ? `<button class="btn-small outline" onclick="showRatingModal('${food.id}', 'food')">
                                    <i class="fas fa-star"></i> Rate
                                </button>`
                                : ""
                            }
                        </div>
                    </div>
                </div>
            `
    )
    .join("");
}

function displayOwnerProperties(properties) {
  const ownerPropertiesGrid = document.getElementById("ownerPropertiesGrid");

  ownerPropertiesGrid.innerHTML = properties
    .map(
      (property) => `
                <div class="card">
                    <img src="${
                      property.images && property.images[0]
                        ? property.images[0]
                        : "https://via.placeholder.com/350x220?text=No+Image"
                    }" 
                         alt="${property.title}" class="card-image">
                    <div class="card-content">
                        <span class="card-type">${property.type.toUpperCase()}</span>
                        <h3 class="card-title">${property.title}</h3>
                        <div class="card-details">
                            <p><i class="fas fa-rupee-sign"></i> <strong>Rent:</strong> ₹${property.rent.toLocaleString()}/month</p>
                            <p><i class="fas fa-phone"></i> ${
                              property.contact
                            }</p>
                        </div>
                        <div class="rating">
                            <span class="stars">${generateStars(
                              property.averageRating
                            )}</span>
                            <span class="review-count">(${
                              property.totalRatings
                            } reviews)</span>
                        </div>
                        <div class="card-actions">
                            <button class="btn-small" onclick="showPropertyDetails('${
                              property.id
                            }')">
                                <i class="fas fa-eye"></i> View
                            </button>
                            <button class="btn-small outline" onclick="deleteProperty('${
                              property.id
                            }')">
                                <i class="fas fa-trash"></i> Delete
                            </button>
                        </div>
                    </div>
                </div>
            `
    )
    .join("");
}

function displayOwnerFood(foodFacilities) {
  const ownerFoodGrid = document.getElementById("ownerFoodGrid");

  ownerFoodGrid.innerHTML = foodFacilities
    .map(
      (food) => `
                <div class="card">
                    <img src="${
                      food.images && food.images[0]
                        ? food.images[0]
                        : "https://via.placeholder.com/350x220?text=No+Image"
                    }" 
                         alt="${food.name}" class="card-image">
                    <div class="card-content">
                        <span class="card-type">${food.type.toUpperCase()}</span>
                        <h3 class="card-title">${food.name}</h3>
                        <div class="card-details">
                            <p><i class="fas fa-tag"></i> <strong>Pricing:</strong> ${
                              food.pricing
                            }</p>
                            <p><i class="fas fa-phone"></i> ${food.contact}</p>
                        </div>
                        <div class="rating">
                            <span class="stars">${generateStars(
                              food.averageRating
                            )}</span>
                            <span class="review-count">(${
                              food.totalRatings
                            } reviews)</span>
                        </div>
                        <div class="card-actions">
                            <button class="btn-small" onclick="showFoodDetails('${
                              food.id
                            }')">
                                <i class="fas fa-eye"></i> View
                            </button>
                            <button class="btn-small outline" onclick="deleteFoodFacility('${
                              food.id
                            }')">
                                <i class="fas fa-trash"></i> Delete
                            </button>
                        </div>
                    </div>
                </div>
            `
    )
    .join("");
}

// Rating Functions
function showRatingModal(itemId, itemType) {
  if (!currentUser || currentUser.role !== "student") {
    showMessage("Only students can rate facilities!", "error");
    return;
  }

  currentRatingItem = itemId;
  currentRatingType = itemType;

  document.getElementById("ratingModalTitle").textContent =
    itemType === "property" ? "Rate Property" : "Rate Food Facility";
  document.getElementById("ratingModal").style.display = "block";

  // Setup star rating
  setupStarRating();
}

function setupStarRating() {
  const stars = document.querySelectorAll(".star"); //html elemnents with class star
  let selectedRating = 0;

  stars.forEach((star, index) => {
    star.addEventListener("click", () => {
      selectedRating = index + 1;
      updateStarDisplay(selectedRating);
    });

    star.addEventListener("mouseover", () => {
      updateStarDisplay(index + 1);
    });
  });

  document.querySelector(".rating-input").addEventListener("mouseleave", () => {
    updateStarDisplay(selectedRating);
  });

  //color the star
  function updateStarDisplay(rating) {
    stars.forEach((star, index) => {
      if (index < rating) {
        star.style.color = "#FFC107";
      } else {
        star.style.color = "#ddd";
      }
    });
  }

  // Set initial display
  updateStarDisplay(0);

  // Handle form submission
  document.getElementById("ratingForm").onsubmit = async (e) => {
    e.preventDefault();

    if (selectedRating === 0) {
      showMessage("Please select a rating!", "error");
      return;
    }

    try {
      showLoading();

      const reviewText = document.getElementById("reviewText").value.trim();

      // Save rating
      await db.collection("ratings").add({
        userId: currentUser.uid,
        itemId: currentRatingItem,
        itemType: currentRatingType,
        rating: selectedRating,
        review: reviewText,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });

      // Update average rating
      await updateAverageRating(currentRatingItem, currentRatingType);

      hideLoading();
      showMessage("Rating submitted successfully!", "success");
      closeModal("ratingModal");
      document.getElementById("ratingForm").reset();

      // Reload the appropriate page
      if (currentRatingType === "property") {
        loadProperties();
        loadOwnerProperties();
      } else {
        loadFoodFacilities();
        loadOwnerFood();
      }

      // Reload student ratings if on dashboard
      if (
        document.getElementById("studentDashboard").classList.contains("active")
      ) {
        loadStudentRatings();
      }
    } catch (error) {
      hideLoading();
      showMessage("Error submitting rating: " + error.message, "error");
    }
  };
}

async function updateAverageRating(itemId, itemType) {
  const collection = itemType === "property" ? "properties" : "food_facilities";

  // Get all ratings for this item
  const ratingsSnapshot = await db
    .collection("ratings")
    .where("itemId", "==", itemId)
    .where("itemType", "==", itemType)
    .get();

  let totalRating = 0;
  let totalCount = 0;

  ratingsSnapshot.forEach((doc) => {
    totalRating += doc.data().rating;
    totalCount++;
  });

  const averageRating = totalCount > 0 ? totalRating / totalCount : 0;

  // Update the item with new average rating
  await db.collection(collection).doc(itemId).update({
    averageRating: averageRating,
    totalRatings: totalCount,
  });
}

// Detail View Functions
// Shows full data like description, amenities, reviews, and images in a popup/modal.
async function showPropertyDetails(propertyId) {
  try {
    showLoading();

    const propertyDoc = await db.collection("properties").doc(propertyId).get();
    if (!propertyDoc.exists) {
      throw new Error("Property not found");
    }

    const property = { id: propertyDoc.id, ...propertyDoc.data() };

    // Get owner info
    let ownerInfo = {};
    try {
      const ownerDoc = await db.collection("users").doc(property.ownerId).get();
      if (ownerDoc.exists) {
        ownerInfo = ownerDoc.data();
      }
    } catch (error) {
      console.error("Error fetching owner info:", error);
    }

    // Get feedbacks for this property
    const feedbacksSnapshot = await db
      .collection("ratings")
      .where("itemId", "==", propertyId)
      .where("itemType", "==", "property")
      .orderBy("createdAt", "desc")
      .get();

    const feedbacks = [];
    const studentIds = new Set();

    feedbacksSnapshot.forEach((doc) => {
      const data = doc.data();
      feedbacks.push(data);
      if (data.userId) {
        studentIds.add(data.userId);
      }
    });

    // Get student names for feedbacks
    const studentNames = {};
    for (const studentId of studentIds) {
      const studentDoc = await db.collection("users").doc(studentId).get();
      if (studentDoc.exists) {
        studentNames[studentId] = studentDoc.data().name;
      }
    }

    const detailsContent = document.getElementById("propertyDetailsContent");
    detailsContent.innerHTML = `
                    <h2 class="modal-title">${property.title}</h2>
                    <div class="card-type">${property.type.toUpperCase()}</div>
                    
                    <div class="modal-section">
                        <h3 class="modal-section-title">Images</h3>
                        ${
                          property.images && property.images.length > 0
                            ? `
                            <div class="modal-images">
                                ${property.images
                                  .map(
                                    (img) => `
                                    <img src="${img}" alt="Property image" class="modal-image">
                                `
                                  )
                                  .join("")}
                            </div>
                        `
                            : "<p>No images available</p>"
                        }
                    </div>
                    
                    <div class="modal-section">
                        <h3 class="modal-section-title">Details</h3>
                        <div class="modal-body">
                            <p><strong>Description:</strong> ${
                              property.description || "Not provided"
                            }</p>
                            <p><strong>Address:</strong> ${property.address}</p>
                            <p><strong>Contact:</strong> ${property.contact}</p>
                            <p><strong>Monthly Rent:</strong> ₹${property.rent.toLocaleString()}</p>
                            
                            ${
                              property.amenities &&
                              property.amenities.length > 0
                                ? `
                                <div style="margin-top: 15px;">
                                    <p><strong>Amenities:</strong></p>
                                    <div class="amenities-list">
                                        ${property.amenities
                                          .map(
                                            (amenity) => `
                                            <span class="amenity-tag">${amenity}</span>
                                        `
                                          )
                                          .join("")}
                                    </div>
                                </div>
                            `
                                : ""
                            }
                            
                            <div class="rating" style="margin: 20px 0;">
                                <span class="stars">${generateStars(
                                  property.averageRating
                                )}</span>
                                <span>${property.averageRating.toFixed(1)} (${
      property.totalRatings
    } reviews)</span>
                            </div>
                            
                            ${
                              ownerInfo.name
                                ? `
                                <p><strong>Listed by:</strong> ${ownerInfo.name}</p>
                            `
                                : ""
                            }
                        </div>
                    </div>
                    
                    ${
                      feedbacks.length > 0
                        ? `
                        <div class="modal-section">
                            <h3 class="modal-section-title">Student Feedback</h3>
                            <div class="modal-body">
                                ${feedbacks
                                  .map(
                                    (feedback) => `
                                    <div class="feedback-item">
                                        <div class="rating" style="margin-bottom: 10px;">
                                            <span class="stars">${generateStars(
                                              feedback.rating
                                            )}</span>
                                        </div>
                                        ${
                                          feedback.review
                                            ? `
                                            <p>${feedback.review}</p>
                                        `
                                            : "<p>No review text provided</p>"
                                        }
                                        <div class="feedback-date">
                                            <p><strong>${
                                              studentNames[feedback.userId] ||
                                              "Anonymous"
                                            }</strong> • 
                                            ${
                                              feedback.createdAt
                                                ? new Date(
                                                    feedback.createdAt.toDate()
                                                  ).toLocaleDateString(
                                                    "en-US",
                                                    {
                                                      year: "numeric",
                                                      month: "long",
                                                      day: "numeric",
                                                    }
                                                  )
                                                : "Recently"
                                            }</p>
                                        </div>
                                    </div>
                                `
                                  )
                                  .join("")}
                            </div>
                        </div>
                    `
                        : "<p>No feedback yet</p>"
                    }
                    
                    ${
                      currentUser && currentUser.role === "student"
                        ? `
                        <div style="text-align: center; margin-top: 30px;">
                            <button class="btn-small" onclick="showRatingModal('${property.id}', 'property')">
                                <i class="fas fa-star"></i> Rate this property
                            </button>
                        </div>
                    `
                        : ""
                    }
                `;

    document.getElementById("propertyDetailsModal").style.display = "block";
    hideLoading();
  } catch (error) {
    hideLoading();
    showMessage("Error loading property details: " + error.message, "error");
    closeModal("propertyDetailsModal");
  }
}

async function showFoodDetails(foodId) {
  try {
    showLoading();

    const foodDoc = await db.collection("food_facilities").doc(foodId).get();
    if (!foodDoc.exists) {
      throw new Error("Food facility not found");
    }

    const food = { id: foodDoc.id, ...foodDoc.data() };

    // Get owner info
    let ownerInfo = {};
    try {
      const ownerDoc = await db.collection("users").doc(food.ownerId).get();
      if (ownerDoc.exists) {
        ownerInfo = ownerDoc.data();
      }
    } catch (error) {
      console.error("Error fetching owner info:", error);
    }

    // Get feedbacks for this food facility
    const feedbacksSnapshot = await db
      .collection("ratings")
      .where("itemId", "==", foodId) //only for this facality
      .where("itemType", "==", "food")
      .orderBy("createdAt", "desc")
      .get();

    const feedbacks = [];
    const studentIds = new Set();

    feedbacksSnapshot.forEach((doc) => {
      const data = doc.data();
      feedbacks.push(data);
      if (data.userId) {
        studentIds.add(data.userId);
      }
    });

    // Get student names for feedbacks
    const studentNames = {};
    for (const studentId of studentIds) {
      const studentDoc = await db.collection("users").doc(studentId).get();
      if (studentDoc.exists) {
        studentNames[studentId] = studentDoc.data().name;
      }
    }

    const detailsContent = document.getElementById("foodDetailsContent");
    detailsContent.innerHTML = `
                    <h2 class="modal-title">${food.name}</h2>
                    <div class="card-type">${food.type.toUpperCase()}</div>
                    
                    <div class="modal-section">
                        <h3 class="modal-section-title">Images</h3>
                        ${
                          food.images && food.images.length > 0
                            ? `
                            <div class="modal-images">
                                ${food.images
                                  .map(
                                    (img) => `
                                    <img src="${img}" alt="Food facility image" class="modal-image">
                                `
                                  )
                                  .join("")}
                            </div>
                        `
                            : "<p>No images available</p>"
                        }
                    </div>
                    
                    <div class="modal-section">
                        <h3 class="modal-section-title">Details</h3>
                        <div class="modal-body">
                            <p><strong>Description:</strong> ${
                              food.description || "Not provided"
                            }</p>
                            <p><strong>Address:</strong> ${food.address}</p>
                            <p><strong>Contact:</strong> ${food.contact}</p>
                            <p><strong>Pricing:</strong> ${food.pricing}</p>
                            
                            ${
                              food.menu
                                ? `
                                <div style="margin-top: 15px;">
                                    <p><strong>Menu/Specialties:</strong></p>
                                    <p style="white-space: pre-line;">${food.menu}</p>
                                </div>
                            `
                                : ""
                            }
                            
                            <div class="rating" style="margin: 20px 0;">
                                <span class="stars">${generateStars(
                                  food.averageRating
                                )}</span>
                                <span>${food.averageRating.toFixed(1)} (${
      food.totalRatings
    } reviews)</span>
                            </div>
                            
                            ${
                              ownerInfo.name
                                ? `
                                <p><strong>Listed by:</strong> ${ownerInfo.name}</p>
                            `
                                : ""
                            }
                        </div>
                    </div>
                    
                    ${
                      feedbacks.length > 0
                        ? `
                        <div class="modal-section">
                            <h3 class="modal-section-title">Student Feedback</h3>
                            <div class="modal-body">
                                ${feedbacks
                                  .map(
                                    (feedback) => `
                                    <div class="feedback-item">
                                        <div class="rating" style="margin-bottom: 10px;">
                                            <span class="stars">${generateStars(
                                              feedback.rating
                                            )}</span>
                                        </div>
                                        ${
                                          feedback.review
                                            ? `
                                            <p>${feedback.review}</p>
                                        `
                                            : "<p>No review text provided</p>"
                                        }
                                        <div class="feedback-date">
                                            <p><strong>${
                                              studentNames[feedback.userId] ||
                                              "Anonymous"
                                            }</strong> • 
                                            ${
                                              feedback.createdAt
                                                ? new Date(
                                                    feedback.createdAt.toDate()
                                                  ).toLocaleDateString(
                                                    "en-US",
                                                    {
                                                      year: "numeric",
                                                      month: "long",
                                                      day: "numeric",
                                                    }
                                                  )
                                                : "Recently"
                                            }</p>
                                        </div>
                                    </div>
                                `
                                  )
                                  .join("")}
                            </div>
                        </div>
                    `
                        : "<p>No feedback yet</p>"
                    }
                    
                    ${
                      currentUser && currentUser.role === "student"
                        ? `
                        <div style="text-align: center; margin-top: 30px;">
                            <button class="btn-small" onclick="showRatingModal('${food.id}', 'food')">
                                <i class="fas fa-star"></i> Rate this facility
                            </button>
                        </div>
                    `
                        : ""
                    }
                `;

    document.getElementById("foodDetailsModal").style.display = "block";
    hideLoading();
  } catch (error) {
    hideLoading();
    showMessage(
      "Error loading food facility details: " + error.message,
      "error"
    );
    closeModal("foodDetailsModal");
  }
}

// Filter Functions
// When user selects filter (type, rent, rating), only matching results are shown.
function filterProperties() {
  loadProperties();
}

function filterFood() {
  loadFoodFacilities();
}

// Delete Functions
async function deleteProperty(propertyId) {
  if (
    !confirm(
      "Are you sure you want to delete this property? This action cannot be undone."
    )
  )
    return;

  try {
    showLoading();
    await db.collection("properties").doc(propertyId).delete();

    // Also delete associated ratings
    const ratingsSnapshot = await db
      .collection("ratings")
      .where("itemId", "==", propertyId)
      .where("itemType", "==", "property")
      .get();

    const batch = db.batch();
    ratingsSnapshot.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();

    hideLoading();
    showMessage("Property deleted successfully!", "success");
    loadOwnerProperties();
  } catch (error) {
    hideLoading();
    showMessage("Error deleting property: " + error.message, "error");
  }
}

async function deleteFoodFacility(foodId) {
  if (
    !confirm(
      "Are you sure you want to delete this food facility? This action cannot be undone."
    )
  )
    return;

  try {
    showLoading();
    await db.collection("food_facilities").doc(foodId).delete();

    // Also delete associated ratings
    const ratingsSnapshot = await db
      .collection("ratings")
      .where("itemId", "==", foodId)
      .where("itemType", "==", "food")
      .get();

    const batch = db.batch();
    ratingsSnapshot.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();

    hideLoading();
    showMessage("Food facility deleted successfully!", "success");
    loadOwnerFood();
  } catch (error) {
    hideLoading();
    showMessage("Error deleting food facility: " + error.message, "error");
  }
}

async function bookFacility(itemId, itemType) {
  if (!currentUser || currentUser.role !== "student") {
    showMessage("Only students can book facilities.", "error");
    return;
  }

  try {
    showLoading();

    await db.collection("bookings").add({
      userId: currentUser.uid,
      itemId: itemId,
      itemType: itemType,
      bookedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });

    hideLoading();
    showMessage("Booking successful!", "success");
  } catch (error) {
    hideLoading();
    showMessage("Error booking facility: " + error.message, "error");
  }
}

// Utility Functions
function generateStars(rating) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  let stars = "";

  for (let i = 0; i < fullStars; i++) {
    stars += "★";
  }

  if (hasHalfStar) {
    stars += "½";
  }

  const emptyStars = 5 - Math.ceil(rating);
  for (let i = 0; i < emptyStars; i++) {
    stars += "☆";
  }

  return stars;
}

function closeModal(modalId) {
  document.getElementById(modalId).style.display = "none";
}

function showMessage(message, type) {
  // Create a temporary message element
  const messageEl = document.createElement("div");
  messageEl.className = type === "error" ? "error" : "success";
  messageEl.innerHTML = `
                <i class="fas ${
                  type === "error" ? "fa-exclamation-circle" : "fa-check-circle"
                }"></i>
                ${message}
            `;
  messageEl.style.position = "fixed";
  messageEl.style.top = "20px";
  messageEl.style.left = "50%";
  messageEl.style.transform = "translateX(-50%)";
  messageEl.style.zIndex = "3000";
  messageEl.style.maxWidth = "90%";
  messageEl.style.width = "auto";
  messageEl.style.padding = "15px 25px";
  messageEl.style.borderRadius = "10px";
  messageEl.style.boxShadow = "0 5px 15px rgba(0, 0, 0, 0.1)";
  messageEl.style.display = "flex";
  messageEl.style.alignItems = "center";
  messageEl.style.gap = "10px";
  messageEl.style.animation = "fadeIn 0.3s ease";

  document.body.appendChild(messageEl);

  setTimeout(() => {
    messageEl.style.animation = "fadeOut 0.3s ease";
    setTimeout(() => {
      document.body.removeChild(messageEl);
    }, 300);
  }, 5000);
}

function showLoading() {
  // Create loading overlay
  const loadingEl = document.createElement("div");
  loadingEl.id = "globalLoading";
  loadingEl.style.position = "fixed";
  loadingEl.style.top = "0";
  loadingEl.style.left = "0";
  loadingEl.style.width = "100%";
  loadingEl.style.height = "100%";
  loadingEl.style.background = "rgba(0, 0, 0, 0.5)";
  loadingEl.style.backdropFilter = "blur(5px)";
  loadingEl.style.zIndex = "4000";
  loadingEl.style.display = "flex";
  loadingEl.style.alignItems = "center";
  loadingEl.style.justifyContent = "center";
  loadingEl.style.transition = "opacity 0.3s ease";
  loadingEl.innerHTML = `
                <div style="background: white; padding: 30px; border-radius: 15px; text-align: center; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);">
                    <div class="spinner"></div>
                    <p style="margin-top: 15px; font-weight: 500;">Loading...</p>
                </div>
            `;

  document.body.appendChild(loadingEl);
}

function hideLoading() {
  const loadingEl = document.getElementById("globalLoading");
  if (loadingEl) {
    loadingEl.style.opacity = "0";
    setTimeout(() => {
      document.body.removeChild(loadingEl);
    }, 300);
  }
}

// Initialize the app
document.addEventListener("DOMContentLoaded", function () {
  // Close modals when clicking outside
  window.addEventListener("click", function (event) {
    const modals = document.querySelectorAll(".modal");
    modals.forEach((modal) => {
      if (event.target === modal) {
        modal.style.display = "none";
      }
    });
  });

  // Add animation styles
  const style = document.createElement("style");
  style.innerHTML = `
                @keyframes fadeIn {
                    from { opacity: 0; transform: translate(-50%, -20px); }
                    to { opacity: 1; transform: translate(-50%, 0); }
                }
                @keyframes fadeOut {
                    from { opacity: 1; transform: translate(-50%, 0); }
                    to { opacity: 0; transform: translate(-50%, -20px); }
                }
            `;
  document.head.appendChild(style);

  showMessage("Welcome to VIT STAYEASY! 🏠", "success");
});

// Load student ratings for student dashboard
async function loadStudentRatings() {
  if (!currentUser || currentUser.role !== "student") return;

  const studentRatingsGrid = document.getElementById("studentRatingsGrid");
  const noRatings = document.getElementById("noRatings");

  studentRatingsGrid.innerHTML = "";
  noRatings.style.display = "none";

  try {
    const ratingsSnapshot = await db
      .collection("ratings")
      .where("userId", "==", currentUser.uid)
      .orderBy("createdAt", "desc")
      .get();

    if (ratingsSnapshot.empty) {
      noRatings.style.display = "block";
      return;
    }

    const ratings = [];
    ratingsSnapshot.forEach((doc) => {
      ratings.push({ id: doc.id, ...doc.data() });
    });

    // Get property/food details for each rating
    for (let rating of ratings) {
      const collection =
        rating.itemType === "property" ? "properties" : "food_facilities";
      const itemDoc = await db.collection(collection).doc(rating.itemId).get();

      if (itemDoc.exists) {
        rating.itemDetails = itemDoc.data();
      }
    }

    studentRatingsGrid.innerHTML = ratings
      .map((rating) => {
        if (!rating.itemDetails) return "";

        const itemName =
          rating.itemType === "property"
            ? rating.itemDetails.title
            : rating.itemDetails.name;
        const itemType =
          rating.itemType === "property"
            ? rating.itemDetails.type
            : rating.itemDetails.type;
        const itemImage =
          rating.itemDetails.images && rating.itemDetails.images[0]
            ? rating.itemDetails.images[0]
            : "https://via.placeholder.com/350x220?text=No+Image";

        return `
                        <div class="card">
                            <img src="${itemImage}" alt="${itemName}" class="card-image">
                            <div class="card-content">
                                <span class="card-type">${itemType.toUpperCase()}</span>
                                <h3 class="card-title">${itemName}</h3>
                                <div class="card-details">
                                    <p><strong>Your Rating:</strong> ${generateStars(
                                      rating.rating
                                    )} (${rating.rating}/5)</p>
                                    ${
                                      rating.review
                                        ? `
                                        <p><strong>Your Review:</strong> ${rating.review.substring(
                                          0,
                                          60
                                        )}${
                                            rating.review.length > 60
                                              ? "..."
                                              : ""
                                          }</p>
                                    `
                                        : ""
                                    }
                                    <p><strong>Rated on:</strong> ${
                                      rating.createdAt
                                        ? new Date(
                                            rating.createdAt.toDate()
                                          ).toLocaleDateString("en-US", {
                                            year: "numeric",
                                            month: "short",
                                            day: "numeric",
                                          })
                                        : "Recently"
                                    }</p>
                                </div>
                                <div class="card-actions">
                                    <button class="btn-small" onclick="${
                                      rating.itemType === "property"
                                        ? "showPropertyDetails"
                                        : "showFoodDetails"
                                    }('${rating.itemId}')">
                                        <i class="fas fa-eye"></i> View Details
                                    </button>
                                </div>
                            </div>
                        </div>
                    `;
      })
      .join("");
  } catch (error) {
    showMessage("Error loading your ratings: " + error.message, "error");
  }
}

let bookingFacilityId = null;
let bookingFacilityType = null;

function bookFacility(id, type) {
  if (!currentUser || currentUser.role !== "student") {
    showMessage("Please log in as a student to book.", "error");
    return;
  }
  bookingFacilityId = id;
  bookingFacilityType = type;
  document.getElementById("confirmationDate").value = "";
  document.getElementById("bookingModal").style.display = "block";
}

async function confirmBooking() {
  const confirmDate = document.getElementById("confirmationDate").value;
  if (!confirmDate) {
    showMessage("Please select a confirmation date.", "error");
    return;
  }

  try {
    showLoading();
    await db.collection("bookings").add({
      studentId: currentUser.uid,
      facilityId: bookingFacilityId,
      type: bookingFacilityType,
      confirmationDate: firebase.firestore.Timestamp.fromDate(
        new Date(confirmDate)
      ),
      status: "pending",
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    hideLoading();
    document.getElementById("bookingModal").style.display = "none";
    showMessage(
      "Booking submitted. Please confirm in person by the selected date.",
      "success"
    );
  } catch (error) {
    hideLoading();
    showMessage("Error while booking: " + error.message, "error");
  }
}

async function loadPendingBookingsForOwner() {
  const container = document.getElementById("bookingApprovalContainer");
  container.innerHTML = "";

  const snapshot = await db
    .collection("bookings")
    .where("status", "==", "pending")
    .get();

  for (const doc of snapshot.docs) {
    const booking = doc.data();

    let studentName = "Unknown";
    try {
      const studentDoc = await db
        .collection("users")
        .doc(booking.studentId)
        .get();
      if (studentDoc.exists) {
        studentName = studentDoc.data().name;
      }
    } catch (err) {}

    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
            <div class="card-content">
                <p><strong>Type:</strong> ${booking.type}</p>
                <p><strong>Facility ID:</strong> ${booking.facilityId}</p>
                <p><strong>Student:</strong> ${studentName}</p>
                <p><strong>Confirmation Date:</strong> ${booking.confirmationDate
                  .toDate()
                  .toDateString()}</p>
                <div class="card-actions">
                    <button class="btn-small" onclick="updateBookingStatus('${
                      doc.id
                    }', 'approved')">Approve</button>
                    <button class="btn-small outline" onclick="updateBookingStatus('${
                      doc.id
                    }', 'cancelled')">Reject</button>
                </div>
            </div>
        `;
    container.appendChild(card);
  }
}

async function updateBookingStatus(id, status) {
  try {
    await db.collection("bookings").doc(id).update({ status });
    showMessage(
      `Booking ${status === "approved" ? "approved" : "cancelled"}`,
      "success"
    );
    loadPendingBookingsForOwner();
  } catch (err) {
    showMessage("Error updating booking: " + err.message, "error");
  }
}

// For Properties Section
// Opens a small Telegram card UI to guide users to join Telegram chat.
document
  .getElementById("telegramBtnProperty")
  .addEventListener("click", function () {
    document.getElementById("telegramCardProperty").style.display = "block";
  });

document
  .getElementById("closeTelegramBtnProperty")
  .addEventListener("click", function () {
    document.getElementById("telegramCardProperty").style.display = "none";
  });

// For Food Facilities Section
document
  .getElementById("telegramBtnFood")
  .addEventListener("click", function () {
    document.getElementById("telegramCardFood").style.display = "block";
  });

document
  .getElementById("closeTelegramBtnFood")
  .addEventListener("click", function () {
    document.getElementById("telegramCardFood").style.display = "none";
  });
